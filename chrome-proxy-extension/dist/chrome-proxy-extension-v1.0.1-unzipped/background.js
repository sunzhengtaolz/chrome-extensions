// background.js - 网络请求代理后台服务

// 存储键
const STORAGE_KEY = 'proxy_rules';
const RULE_ID_PREFIX = 1000;

// 插件初始化
chrome.runtime.onInstalled.addListener(async () => {
  console.log('🚀 [PROXY-INIT] 网页请求代理插件已安装');
  console.log('🚀 [PROXY-INIT] 开始初始化代理规则...');
  await initializeRules();
  console.log('🚀 [PROXY-INIT] 插件初始化完成');
});

// 初始化规则
async function initializeRules() {
  try {
    console.log('🔄 [RULE-INIT] 正在加载存储的代理规则...');
    const result = await chrome.storage.local.get(STORAGE_KEY);
    const rules = result[STORAGE_KEY] || [];
    console.log(`🔄 [RULE-INIT] 找到 ${rules.length} 条存储的规则`);
    await updateDeclarativeRules(rules);
    console.log('🔄 [RULE-INIT] 规则初始化完成');
  } catch (error) {
    console.error('❌ [RULE-INIT] 初始化规则失败:', error);
  }
}

// 更新declarativeNetRequest规则
async function updateDeclarativeRules(rules) {
  try {
    console.log('🔧 [RULE-UPDATE] 开始更新declarativeNetRequest规则...');
    console.log(`🔧 [RULE-UPDATE] 待处理规则数量: ${rules.length}`);
    
    // 清除所有现有规则
    const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
    const ruleIdsToRemove = existingRules.map(rule => rule.id);
    console.log(`🔧 [RULE-UPDATE] 找到 ${existingRules.length} 条现有规则，准备清除`);
    
    if (ruleIdsToRemove.length > 0) {
      await chrome.declarativeNetRequest.updateDynamicRules({
        removeRuleIds: ruleIdsToRemove
      });
      console.log(`🗑️ [RULE-REMOVE] 已清除 ${ruleIdsToRemove.length} 条旧规则`);
    }

    // 添加新规则
    const newRules = [];
    console.log('🔨 [RULE-BUILD] 开始构建新规则...');
    
    rules.forEach((rule, index) => {
      console.log(`🔍 [RULE-PROCESS] 处理规则 ${index + 1}: ${rule.name}`);
      console.log(`🔍 [RULE-PROCESS] 状态: ${rule.enabled ? '启用' : '禁用'}`);
      
      if (rule.enabled && (rule.domain || rule.path)) {
        console.log(`✅ [RULE-VALID] 规则 ${index + 1} 通过验证，开始处理...`);
        
        // 获取代理类型
        const proxyType = rule.proxyType || 'redirect';
        console.log(`🔍 [RULE-TYPE] 规则 ${index + 1}: ${proxyType === 'redirect' ? '重定向代理' : '自定义响应'}模式`);
        
        // 根据规则类型创建 URL过滤器
        let urlFilter;
        let regexFilter;
        let regexSubstitution;
        
        if (proxyType === 'redirect') {
          // 重定向模式 - 到其他域名
          if (!rule.targetDomain) {
            console.log(`❌ [RULE-INVALID] 规则 ${index + 1} 重定向模式缺少目标域名，已跳过`);
            return;
          }
          
          // 清理目标域名，移除协议前缀
          const cleanTargetDomain = rule.targetDomain.replace(/^https?:\/\//, '');
          
          if (rule.domain && rule.path) {
            // 既有域名又有路径 - 修复路径匹配逻辑
            console.log(`🔍 [RULE-TYPE] 规则 ${index + 1}: 域名+路径匹配模式`);
            const escapedDomain = rule.domain.replace(/\./g, '\\.');
            const escapedPath = rule.path.replace(/\//g, '\\/').replace(/\./g, '\\.');
            // 修复：支持直接以指定路径开头的URL，使用包含匹配
            regexFilter = `^https?:\/\/${escapedDomain}(.*${escapedPath}.*)`;
            regexSubstitution = `https://${cleanTargetDomain}\\1`;
          } else if (rule.domain) {
            // 只有域名
            console.log(`🔍 [RULE-TYPE] 规则 ${index + 1}: 仅域名匹配模式`);
            regexFilter = `^https?:\/\/${rule.domain.replace(/\./g, '\\.')}(\/.*)`;
            regexSubstitution = `https://${cleanTargetDomain}\\1`;
          } else if (rule.path) {
            // 只有路径
            console.log(`🔍 [RULE-TYPE] 规则 ${index + 1}: 仅路径匹配模式`);
            const escapedPath = rule.path.replace(/\//g, '\\/').replace(/\./g, '\\.');
            regexFilter = `^(https?:\/\/[^\/]+)(.*${escapedPath}.*)`;
            regexSubstitution = `https://${cleanTargetDomain}\\2`;
          }
        } else if (proxyType === 'response') {
          // 自定义响应模式 - 返回 JSON 数据
          if (!rule.responseContent) {
            console.log(`❌ [RULE-INVALID] 规则 ${index + 1} 响应模式缺少响应内容，已跳过`);
            return;
          }
          
          // 验证 JSON 格式
          try {
            JSON.parse(rule.responseContent);
          } catch (e) {
            console.log(`❌ [RULE-INVALID] 规则 ${index + 1} 响应内容不是有效的 JSON，已跳过`);
            return;
          }
          
          // 创建 data: URL 用于返回自定义响应
          const encodedResponse = encodeURIComponent(rule.responseContent);
          const dataUrl = `data:application/json;charset=utf-8,${encodedResponse}`;
          
          if (rule.domain && rule.path) {
            // 既有域名又有路径
            console.log(`🔍 [RULE-TYPE] 规则 ${index + 1}: 域名+路径响应模式`);
            const escapedDomain = rule.domain.replace(/\./g, '\\.');
            const escapedPath = rule.path.replace(/\//g, '\\/').replace(/\./g, '\\.');
            regexFilter = `^https?:\/\/${escapedDomain}(.*${escapedPath}.*)`;
            regexSubstitution = dataUrl;
          } else if (rule.domain) {
            // 只有域名
            console.log(`🔍 [RULE-TYPE] 规则 ${index + 1}: 仅域名响应模式`);
            regexFilter = `^https?:\/\/${rule.domain.replace(/\./g, '\\.')}(\/.*)`;
            regexSubstitution = dataUrl;
          } else if (rule.path) {
            // 只有路径
            console.log(`🔍 [RULE-TYPE] 规则 ${index + 1}: 仅路径响应模式`);
            const escapedPath = rule.path.replace(/\//g, '\\/').replace(/\./g, '\\.');
            regexFilter = `^(https?:\/\/[^\/]+)(.*${escapedPath}.*)`;
            regexSubstitution = dataUrl;
          }
        }
        
        const ruleConfig = {
          id: RULE_ID_PREFIX + index,
          priority: 1,
          condition: {
            resourceTypes: ["main_frame", "sub_frame", "stylesheet", "script", "image", "font", "object", "xmlhttprequest", "ping", "csp_report", "media", "websocket", "other"]
          },
          action: {
            type: "redirect",
            redirect: {
              regexSubstitution: regexSubstitution
            }
          }
        };
        
        // 添加正则条件
        ruleConfig.condition.regexFilter = regexFilter;
        
        newRules.push(ruleConfig);
        
        console.log(`✅ [RULE-CREATED] 规则 ${index + 1} 创建成功:`);
        console.log(`  🎯 [域名]: ${rule.domain || '无'}`);
        console.log(`  🛤️ [路径]: ${rule.path || '无'}`);
        console.log(`  🔧 [类型]: ${proxyType === 'redirect' ? '重定向到 ' + rule.targetDomain : '自定义响应'}`);
        console.log(`  🔍 [正则]: ${regexFilter}`);
        console.log(`  🔄 [替换]: ${regexSubstitution}`);
        console.log(`  🆔 [ID]: ${ruleConfig.id}`);
      } else {
        console.log(`❌ [RULE-INVALID] 规则 ${index + 1} 不符合条件，已跳过`);
        if (!rule.enabled) console.log(`  原因: 规则已禁用`);
        if (!(rule.domain || rule.path)) console.log(`  原因: 缺少域名或路径`);
      }
    });

    if (newRules.length > 0) {
      console.log(`🚀 [RULE-APPLY] 正在应用 ${newRules.length} 条新规则到Chrome...`);
      
      await chrome.declarativeNetRequest.updateDynamicRules({
        addRules: newRules
      });
      
      console.log(`✅ [RULE-APPLIED] 所有规则已成功应用到Chrome`);
      
      // 验证规则是否正确添加
      const addedRules = await chrome.declarativeNetRequest.getDynamicRules();
      console.log(`🔍 [RULE-VERIFY] 当前活跃规则数量: ${addedRules.length}`);
      console.log('🔍 [RULE-VERIFY] 已添加的规则详情:', addedRules);
      
      // 测试每个规则的正则匹配
      console.log('🧪 [RULE-TEST] 开始测试规则匹配...');
      newRules.forEach((rule, index) => {
        const testUrl = 'https://flowmore.pingpongx.com/api/flowmore/flowmore-data-center/v1/front/order/activity/pageQuery';
        
        console.log(`🧪 [TEST-${index + 1}] 测试规则 ${index + 1}:`);
        console.log(`  🎯 [TEST-URL]: ${testUrl}`);
        console.log(`  🔍 [TEST-REGEX]: ${rule.condition.regexFilter}`);
        
        // 创建正则对象并测试
        try {
          const regex = new RegExp(rule.condition.regexFilter);
          const matches = testUrl.match(regex);
          
          console.log(`  📊 [TEST-RESULT]: ${matches ? '✅ 匹配成功' : '❌ 匹配失败'}`);
          
          if (matches) {
            console.log(`  🎯 [CAPTURE-GROUP]: ${matches[1] || '无捕获组'}`);
            const expectedResult = rule.action.redirect.regexSubstitution.replace('\\\\1', matches[1] || '');
            console.log(`  🔄 [EXPECTED-REDIRECT]: ${expectedResult}`);
            console.log(`  ✅ [REGEX-STATUS]: 正则匹配正常，代理应该生效`);
          } else {
            console.log(`  ❌ [REGEX-STATUS]: 正则匹配失败，代理不会生效`);
            console.log(`  🔧 [DEBUG-HINT]: 请检查域名和路径配置是否正确`);
          }
        } catch (regexError) {
          console.log(`  ❌ [REGEX-ERROR]: 正则表达式无效: ${regexError.message}`);
        }
      });
      
      console.log('🧪 [RULE-TEST] 规则测试完成');
    } else {
      console.log('⚠️ [RULE-APPLY] 没有有效规则需要应用');
    }

    console.log(`✅ [RULE-UPDATE] 已更新 ${newRules.length} 条代理规则，更新完成`);
  } catch (error) {
    console.error('❌ [RULE-UPDATE] 更新规则失败:', error);
    console.error('❌ [RULE-UPDATE] 错误详情:', error.stack);
  }
}

// 监听来自popup的消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // 使用立即执行的异步函数来处理消息
  (async () => {
    try {
      switch (message.action) {
        case 'getRules':
          const result = await chrome.storage.local.get(STORAGE_KEY);
          sendResponse({ success: true, rules: result[STORAGE_KEY] || [] });
          break;

        case 'saveRules':
          await chrome.storage.local.set({ [STORAGE_KEY]: message.rules });
          await updateDeclarativeRules(message.rules);
          sendResponse({ success: true });
          break;

        case 'addRule':
          console.log('📝 [USER-ACTION] 用户请求添加新规则');
          console.log('📝 [USER-ACTION] 规则内容:', message.rule);
          
          const currentRules = await chrome.storage.local.get(STORAGE_KEY);
          const rules = currentRules[STORAGE_KEY] || [];
          
          // 验证规则
          if (!isValidRule(message.rule)) {
            console.log('❌ [RULE-VALIDATION] 规则验证失败');
            sendResponse({ success: false, error: '无效的规则格式' });
            break;
          }
          
          console.log('✅ [RULE-VALIDATION] 规则验证成功');

          // 添加规则
          const newRule = {
            id: Date.now(),
            name: message.rule.name || '未命名规则',
            domain: message.rule.domain || '',
            path: message.rule.path || '',
            proxyType: message.rule.proxyType || 'redirect',
            targetDomain: message.rule.targetDomain || '',
            responseContent: message.rule.responseContent || '',
            enabled: message.rule.enabled !== false,
            createdAt: new Date().toISOString()
          };
          
          rules.push(newRule);
          console.log(`💾 [RULE-STORAGE] 规则已添加到存储，当前总数: ${rules.length}`);

          await chrome.storage.local.set({ [STORAGE_KEY]: rules });
          console.log('💾 [RULE-STORAGE] 规则存储成功');
          
          await updateDeclarativeRules(rules);
          
          sendResponse({ success: true, rules });
          break;

        case 'editRule':
          console.log('📋 [USER-ACTION] 用户请求编辑规则');
          console.log('📋 [USER-ACTION] 编辑内容:', message.rule);
          
          const editRules = await chrome.storage.local.get(STORAGE_KEY);
          const originalEditRules = editRules[STORAGE_KEY] || [];
          
          // 验证规则
          if (!isValidRule(message.rule)) {
            console.log('❌ [RULE-VALIDATION] 编辑规则验证失败');
            sendResponse({ success: false, error: '无效的规则格式' });
            break;
          }
          
          console.log('✅ [RULE-VALIDATION] 编辑规则验证成功');
          
          // 更新规则
          const targetEditRuleId = typeof message.rule.id === 'string' ? parseInt(message.rule.id) : message.rule.id;
          let foundEditRule = false;
          
          const updatedEditRules = originalEditRules.map(rule => {
            if (rule.id === targetEditRuleId) {
              foundEditRule = true;
              console.log(`🎯 [RULE-EDIT] 找到要编辑的规则: ${rule.name} (ID: ${rule.id})`);
              return {
                ...message.rule,
                id: rule.id, // 保持原有ID
                createdAt: rule.createdAt // 保持创建时间
              };
            }
            return rule;
          });
          
          if (!foundEditRule) {
            console.log('⚠️ [RULE-EDIT] 警告: 没有找到匹配的规则进行编辑');
            sendResponse({ success: false, error: '找不到要编辑的规则' });
            break;
          }
          
          console.log(`💾 [RULE-EDIT] 规则编辑存储已更新`);
          
          await chrome.storage.local.set({ [STORAGE_KEY]: updatedEditRules });
          console.log('💾 [RULE-EDIT] 规则存储成功');
          
          await updateDeclarativeRules(updatedEditRules);
          console.log('✅ [RULE-EDIT] 规则编辑完成');
          
          sendResponse({ success: true, rules: updatedEditRules });
          break;

        case 'deleteRule':
          console.log('🗑️ [USER-ACTION] 用户请求删除规则');
          console.log('🗑️ [USER-ACTION] 规则ID:', message.ruleId, '类型:', typeof message.ruleId);
          
          const allRules = await chrome.storage.local.get(STORAGE_KEY);
          const originalRules = allRules[STORAGE_KEY] || [];
          console.log(`🗑️ [RULE-DELETE] 删除前规则总数: ${originalRules.length}`);
          
          // 确保ruleId是数字类型进行比较
          const targetRuleId = typeof message.ruleId === 'string' ? parseInt(message.ruleId) : message.ruleId;
          const filteredRules = originalRules.filter(rule => {
            const ruleIdMatch = rule.id !== targetRuleId;
            if (!ruleIdMatch) {
              console.log(`🎯 [RULE-DELETE] 找到要删除的规则: ${rule.name} (ID: ${rule.id})`);
            }
            return ruleIdMatch;
          });
          
          console.log(`🗑️ [RULE-DELETE] 删除后规则总数: ${filteredRules.length}`);
          
          if (filteredRules.length === originalRules.length) {
            console.log('⚠️ [RULE-DELETE] 警告: 没有找到匹配的规则进行删除');
          }
          
          await chrome.storage.local.set({ [STORAGE_KEY]: filteredRules });
          console.log('💾 [RULE-DELETE] 规则存储已更新');
          
          await updateDeclarativeRules(filteredRules);
          console.log('✅ [RULE-DELETE] 规则删除完成');
          
          sendResponse({ success: true, rules: filteredRules });
          break;

        case 'toggleRule':
          console.log('🔄 [USER-ACTION] 用户请求切换规则状态');
          console.log('🔄 [USER-ACTION] 规则ID:', message.ruleId, '类型:', typeof message.ruleId);
          
          const toggleRules = await chrome.storage.local.get(STORAGE_KEY);
          const originalToggleRules = toggleRules[STORAGE_KEY] || [];
          console.log(`🔄 [RULE-TOGGLE] 切换前规则总数: ${originalToggleRules.length}`);
          
          // 确保ruleId是数字类型进行比较
          const targetToggleRuleId = typeof message.ruleId === 'string' ? parseInt(message.ruleId) : message.ruleId;
          let foundRule = false;
          
          const updatedRules = originalToggleRules.map(rule => {
            if (rule.id === targetToggleRuleId) {
              foundRule = true;
              const newStatus = !rule.enabled;
              console.log(`🎯 [RULE-TOGGLE] 找到要切换的规则: ${rule.name} (ID: ${rule.id})`);
              console.log(`🔄 [RULE-TOGGLE] 状态变更: ${rule.enabled ? '启用' : '禁用'} → ${newStatus ? '启用' : '禁用'}`);
              return { ...rule, enabled: newStatus };
            }
            return rule;
          });
          
          if (!foundRule) {
            console.log('⚠️ [RULE-TOGGLE] 警告: 没有找到匹配的规则进行状态切换');
          }

          await chrome.storage.local.set({ [STORAGE_KEY]: updatedRules });
          console.log('💾 [RULE-TOGGLE] 规则存储已更新');
          
          await updateDeclarativeRules(updatedRules);
          console.log('✅ [RULE-TOGGLE] 规则状态切换完成');
          
          sendResponse({ success: true, rules: updatedRules });
          break;

        case 'openPopup':
          // 打开插件popup
          chrome.action.openPopup();
          sendResponse({ success: true });
          break;

        default:
          sendResponse({ success: false, error: '未知操作' });
      }
    } catch (error) {
      console.error('处理消息失败:', error);
      sendResponse({ success: false, error: error.message });
    }
  })();
  
  return true; // 保持消息通道开放用于异步响应
});

// 验证规则格式
function isValidRule(rule) {
  if (!rule || typeof rule !== 'object') return false;
  
  // 必须有域名或路径中的至少一个
  if ((!rule.domain || !rule.domain.trim()) && (!rule.path || !rule.path.trim())) {
    return false;
  }
  
  // 根据代理类型验证
  const proxyType = rule.proxyType || 'redirect';
  
  if (proxyType === 'redirect') {
    // 重定向模式需要目标域名
    if (!rule.targetDomain || typeof rule.targetDomain !== 'string') return false;
    
    // 验证域名格式
    if (rule.domain && !isValidDomain(rule.domain.trim())) {
      return false;
    }
    
    // 验证目标域名格式
    if (!isValidDomain(rule.targetDomain.trim())) {
      return false;
    }
  } else if (proxyType === 'response') {
    // 响应模式需要响应内容
    if (!rule.responseContent || typeof rule.responseContent !== 'string') return false;
    
    // 验证JSON格式
    try {
      JSON.parse(rule.responseContent.trim());
    } catch (e) {
      return false;
    }
    
    // 验证域名格式
    if (rule.domain && !isValidDomain(rule.domain.trim())) {
      return false;
    }
  }
  
  return true;
}

// 验证URL格式
function isValidUrl(string) {
  try {
    new URL(string);
    return true;
  } catch (_) {
    return false;
  }
}

// 验证域名格式
function isValidDomain(domain) {
  // 移除协议前缀
  const cleanDomain = domain.replace(/^https?:\/\//, '');
  const domainRegex = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;
  return domainRegex.test(cleanDomain) || isValidUrl('http://' + cleanDomain);
}

// 插件卸载时清理
chrome.runtime.onSuspend.addListener(() => {
  console.log('网页请求代理插件暂停');
});

// 错误处理
self.addEventListener('error', (event) => {
  console.error('❌ [PLUGIN-ERROR] 插件错误:', event.error);
});

// 添加网络请求监听器来跟踪代理执行（辅助调试）
// 监听请求开始
if (chrome.webRequest && chrome.webRequest.onBeforeRequest) {
  chrome.webRequest.onBeforeRequest.addListener(
    (details) => {
      // 检查是否匹配我们的目标域名
      if (details.url.includes('flowmore.pingpongx.com') && details.url.includes('/api/')) {
        console.log(`📮 [REQUEST-START] 检测到目标请求:`);
        console.log(`  🎯 [URL]: ${details.url}`);
        console.log(`  🔖 [METHOD]: ${details.method}`);
        console.log(`  🆔 [REQUEST-ID]: ${details.requestId}`);
        console.log(`  🕰️ [TIMESTAMP]: ${new Date(details.timeStamp).toISOString()}`);
        console.log(`  ℹ️ [NOTE]: 如果代理生效，此请求将被重定向`);
      }
      
      // 检查是否是被代理后的请求
      if (details.url.includes('www.baidu.com') && details.url.includes('/api/')) {
        console.log(`🚀 [PROXY-DETECTED] 检测到代理后的请求:`);
        console.log(`  🎯 [PROXY-URL]: ${details.url}`);
        console.log(`  🔖 [METHOD]: ${details.method}`);
        console.log(`  🆔 [REQUEST-ID]: ${details.requestId}`);
        console.log(`  ✅ [STATUS]: 代理成功执行！`);
      }
    },
    { urls: ["<all_urls>"] },
    ["requestBody"]
  );
}

// 监听请求完成
if (chrome.webRequest && chrome.webRequest.onCompleted) {
  chrome.webRequest.onCompleted.addListener(
    (details) => {
      if (details.url.includes('www.baidu.com') && details.url.includes('/api/')) {
        console.log(`✅ [PROXY-COMPLETED] 代理请求完成:`);
        console.log(`  🎯 [URL]: ${details.url}`);
        console.log(`  📊 [STATUS]: ${details.statusCode}`);
        console.log(`  🆔 [REQUEST-ID]: ${details.requestId}`);
      }
    },
    { urls: ["<all_urls>"] }
  );
}

// 监听请求错误
if (chrome.webRequest && chrome.webRequest.onErrorOccurred) {
  chrome.webRequest.onErrorOccurred.addListener(
    (details) => {
      if (details.url.includes('flowmore.pingpongx.com') || details.url.includes('www.baidu.com')) {
        console.log(`❌ [REQUEST-ERROR] 请求错误:`);
        console.log(`  🎯 [URL]: ${details.url}`);
        console.log(`  ❌ [ERROR]: ${details.error}`);
        console.log(`  🆔 [REQUEST-ID]: ${details.requestId}`);
      }
    },
    { urls: ["<all_urls>"] }
  );
}

console.log('🚀 [PROXY-PLUGIN] 网页请求代理插件后台服务已启动，网络监听器已激活');