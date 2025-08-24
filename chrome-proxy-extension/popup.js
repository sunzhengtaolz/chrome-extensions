// popup.js - 弹窗界面逻辑

document.addEventListener('DOMContentLoaded', async () => {
    await initializePopup();
    bindEvents();
});

// 全局变量
let currentRules = [];

// 通用消息发送函数
async function sendMessage(message, timeout = 5000) {
    return new Promise((resolve, reject) => {
        const timeoutId = setTimeout(() => {
            reject(new Error('请求超时，请检查插件是否正常运行'));
        }, timeout);
        
        try {
            chrome.runtime.sendMessage(message, (response) => {
                clearTimeout(timeoutId);
                
                if (chrome.runtime.lastError) {
                    reject(new Error('插件连接失败: ' + chrome.runtime.lastError.message));
                    return;
                }
                
                if (!response) {
                    reject(new Error('未收到后台响应，请重新加载插件'));
                    return;
                }
                
                if (response.success) {
                    resolve(response);
                } else {
                    reject(new Error(response.error || '操作失败'));
                }
            });
        } catch (error) {
            clearTimeout(timeoutId);
            reject(error);
        }
    });
}

// 初始化弹窗
async function initializePopup() {
    try {
        // 检查后台连接
        await checkBackgroundConnection();
        
        await loadRules();
        updateRulesDisplay();
        updateStatus();
        
        // 初始化代理类型切换
        toggleProxyTypeFields();
    } catch (error) {
        console.error('初始化失败:', error);
        showToast('初始化失败: ' + error.message, 'error');
        
        // 显示重试按钮
        showRetryButton();
    }
}

// 检查后台连接
async function checkBackgroundConnection() {
    try {
        // 发送一个简单的ping消息来检查连接
        await sendMessage({ action: 'getRules' }, 3000);
    } catch (error) {
        throw new Error('插件后台服务无响应，请重新加载插件');
    }
}

// 显示重试按钮
function showRetryButton() {
    const container = document.querySelector('.container');
    if (!container.querySelector('.retry-button')) {
        const retryBtn = document.createElement('button');
        retryBtn.className = 'btn btn-primary retry-button';
        retryBtn.textContent = '重新初始化';
        retryBtn.style.margin = '10px auto';
        retryBtn.style.display = 'block';
        retryBtn.addEventListener('click', async () => {
            retryBtn.remove();
            await initializePopup();
        });
        container.appendChild(retryBtn);
    }
}

// 绑定事件
function bindEvents() {
    // 添加规则表单
    document.getElementById('addRuleForm').addEventListener('submit', handleAddRule);
    
    // 编辑规则表单
    document.getElementById('editRuleForm').addEventListener('submit', handleEditRule);
    
    // 代理类型切换事件
    document.querySelectorAll('input[name="proxyType"]').forEach(radio => {
        radio.addEventListener('change', toggleProxyTypeFields);
    });
    
    document.querySelectorAll('input[name="editProxyType"]').forEach(radio => {
        radio.addEventListener('change', toggleEditProxyTypeFields);
    });
    
    // 导入导出功能
    document.getElementById('exportRules').addEventListener('click', exportRules);
    document.getElementById('importRules').addEventListener('click', () => {
        document.getElementById('importFile').click();
    });
    document.getElementById('importFile').addEventListener('change', handleImportRules);
    
    // 帮助弹窗
    document.getElementById('helpLink').addEventListener('click', (e) => {
        e.preventDefault();
        document.getElementById('helpModal').style.display = 'block';
    });
    
    document.querySelector('.close').addEventListener('click', () => {
        document.getElementById('helpModal').style.display = 'none';
    });
    
    // 编辑弹窗控制
    document.querySelector('.edit-close').addEventListener('click', closeEditModal);
    document.querySelector('.edit-cancel').addEventListener('click', closeEditModal);
    
    // 规则管理页面跳转
    document.getElementById('headerManageBtn').addEventListener('click', openManagePage);
    document.getElementById('quickManageBtn').addEventListener('click', openManagePage);
    document.getElementById('manageRulesBtn').addEventListener('click', openManagePage);
    document.getElementById('manageRulesMainBtn').addEventListener('click', openManagePage);
    
    window.addEventListener('click', (e) => {
        const helpModal = document.getElementById('helpModal');
        const editModal = document.getElementById('editModal');
        if (e.target === helpModal) {
            helpModal.style.display = 'none';
        }
        if (e.target === editModal) {
            editModal.style.display = 'none';
        }
    });
}

// 切换代理类型显示
function toggleProxyTypeFields() {
    const proxyType = document.querySelector('input[name="proxyType"]:checked').value;
    const targetDomainGroup = document.getElementById('targetDomain').closest('.form-group');
    const responseContentGroup = document.getElementById('responseContentGroup');
    
    if (proxyType === 'redirect') {
        targetDomainGroup.style.display = 'block';
        responseContentGroup.style.display = 'none';
        document.getElementById('targetDomain').required = true;
        document.getElementById('responseContent').required = false;
    } else {
        targetDomainGroup.style.display = 'none';
        responseContentGroup.style.display = 'block';
        document.getElementById('targetDomain').required = false;
        document.getElementById('responseContent').required = true;
    }
}

// 切换编辑代理类型显示
function toggleEditProxyTypeFields() {
    const proxyType = document.querySelector('input[name="editProxyType"]:checked').value;
    const targetDomainGroup = document.getElementById('editTargetDomainGroup');
    const responseContentGroup = document.getElementById('editResponseContentGroup');
    
    if (proxyType === 'redirect') {
        targetDomainGroup.style.display = 'block';
        responseContentGroup.style.display = 'none';
        document.getElementById('editTargetDomain').required = true;
        document.getElementById('editResponseContent').required = false;
    } else {
        targetDomainGroup.style.display = 'none';
        responseContentGroup.style.display = 'block';
        document.getElementById('editTargetDomain').required = false;
        document.getElementById('editResponseContent').required = true;
    }
}

// 打开编辑模态框
function openEditModal(rule) {
    console.log('📋 [UI-EDIT] 打开编辑规则模态框:', rule.name);
    
    // 预填充数据
    document.getElementById('editRuleId').value = rule.id;
    document.getElementById('editRuleName').value = rule.name;
    document.getElementById('editDomain').value = rule.domain || '';
    document.getElementById('editPath').value = rule.path || '';
    document.getElementById('editEnableRule').checked = rule.enabled;
    
    // 设置代理类型
    const proxyType = rule.proxyType || 'redirect';
    document.querySelector(`input[name="editProxyType"][value="${proxyType}"]`).checked = true;
    
    if (proxyType === 'redirect') {
        document.getElementById('editTargetDomain').value = rule.targetDomain || '';
        document.getElementById('editResponseContent').value = '';
    } else {
        document.getElementById('editTargetDomain').value = '';
        document.getElementById('editResponseContent').value = rule.responseContent || '';
    }
    
    // 更新字段显示
    toggleEditProxyTypeFields();
    
    // 显示模态框
    document.getElementById('editModal').style.display = 'block';
}

// 打开规则管理页面
function openManagePage() {
    console.log('📊 [MANAGE-PAGE] 用户请求打开规则管理页面');
    
    try {
        // 创建新标签页
        chrome.tabs.create({
            url: chrome.runtime.getURL('manage.html'),
            active: true
        }, (tab) => {
            if (chrome.runtime.lastError) {
                console.error('❌ [MANAGE-PAGE] 创建管理页面失败:', chrome.runtime.lastError);
                showToast('无法打开管理页面', 'error');
                return;
            }
            
            console.log('✅ [MANAGE-PAGE] 管理页面已打开, Tab ID:', tab.id);
            showToast('管理页面已打开', 'success');
            
            // 关闭当前弹窗
            window.close();
        });
    } catch (error) {
        console.error('❌ [MANAGE-PAGE] 打开管理页面遇到错误:', error);
        showToast('打开管理页面失败: ' + error.message, 'error');
    }
}

// 关闭编辑模态框
function closeEditModal() {
    const editModal = document.getElementById('editModal');
    const editForm = document.getElementById('editRuleForm');
    
    if (editModal) {
        editModal.style.display = 'none';
    }
    if (editForm) {
        editForm.reset();
    }
    
    console.log('✅ [EDIT-MODAL] 编辑模态框已关闭');
}

async function loadRules() {
    try {
        const response = await sendMessage({ action: 'getRules' });
        currentRules = response.rules || [];
    } catch (error) {
        console.error('加载规则失败:', error);
        throw error;
    }
}

// 处理添加规则
async function handleAddRule(e) {
    e.preventDefault();
    
    const form = e.target;
    const formData = new FormData(form);
    
    // 获取代理类型
    const proxyType = formData.get('proxyType') || 'redirect';
    
    // 更安全的数据获取方式
    const rule = {
        name: (formData.get('ruleName') || '').toString().trim() || '未命名规则',
        domain: (formData.get('domain') || '').toString().trim(),
        path: (formData.get('path') || '').toString().trim(),
        proxyType: proxyType,
        enabled: document.getElementById('enableRule').checked
    };
    
    // 根据代理类型设置不同字段
    if (proxyType === 'redirect') {
        rule.targetDomain = (formData.get('targetDomain') || '').toString().trim();
        rule.responseContent = '';
    } else {
        rule.targetDomain = '';
        rule.responseContent = (formData.get('responseContent') || '').toString().trim();
    }
    
    console.log('📋 [UI-ADD] 正在添加规则:', rule);
    
    // 验证输入
    if (!validateRule(rule)) {
        return;
    }
    
    try {
        await addRule(rule);
        form.reset();
        document.getElementById('enableRule').checked = true;
        // 重置代理类型选择
        document.querySelector('input[name="proxyType"][value="redirect"]').checked = true;
        toggleProxyTypeFields();
        showToast('规则添加成功', 'success');
    } catch (error) {
        console.error('❌ [UI-ADD] 添加规则失败:', error);
        showToast('添加规则失败: ' + error.message, 'error');
    }
}

// 处理编辑规则
async function handleEditRule(e) {
    e.preventDefault();
    
    const form = e.target;
    const formData = new FormData(form);
    
    // 获取代理类型
    const proxyType = formData.get('editProxyType') || 'redirect';
    const ruleId = parseInt(formData.get('editRuleId'));
    
    // 更安全的数据获取方式
    const rule = {
        id: ruleId,
        name: (formData.get('editRuleName') || '').toString().trim() || '未命名规则',
        domain: (formData.get('editDomain') || '').toString().trim(),
        path: (formData.get('editPath') || '').toString().trim(),
        proxyType: proxyType,
        enabled: document.getElementById('editEnableRule').checked
    };
    
    // 根据代理类型设置不同字段
    if (proxyType === 'redirect') {
        rule.targetDomain = (formData.get('editTargetDomain') || '').toString().trim();
        rule.responseContent = '';
    } else {
        rule.targetDomain = '';
        rule.responseContent = (formData.get('editResponseContent') || '').toString().trim();
    }
    
    console.log('📋 [UI-EDIT] 正在编辑规则:', rule);
    
    // 验证输入
    if (!validateRule(rule, true)) {
        return;
    }
    
    try {
        await editRule(rule);
        closeEditModal();
        showToast('规则编辑成功', 'success');
    } catch (error) {
        console.error('❌ [UI-EDIT] 编辑规则失败:', error);
        showToast('编辑规则失败: ' + error.message, 'error');
    }
}

// 验证规则
function validateRule(rule, isEdit = false) {
    if (!rule.name || !rule.name.trim()) {
        showToast('请输入规则名称', 'error');
        return false;
    }
    
    // 检查规则名称是否重复
    const duplicateRule = currentRules.find(existingRule => {
        // 编辑时排除当前规则本身
        if (isEdit && rule.id && existingRule.id === rule.id) {
            return false;
        }
        return existingRule.name.trim().toLowerCase() === rule.name.trim().toLowerCase();
    });
    
    if (duplicateRule) {
        showToast(`规则名称 "${rule.name.trim()}" 已存在，请使用不同的名称`, 'error');
        console.log('❌ [RULE-VALIDATION] 规则名称重复:', rule.name, '与现有规则冲突:', duplicateRule);
        return false;
    }
    
    // 域名和路径至少需要一个
    if ((!rule.domain || !rule.domain.trim()) && (!rule.path || !rule.path.trim())) {
        showToast('请至少填写拦截域名或拦截路径', 'error');
        return false;
    }
    
    // 根据代理类型验证
    const proxyType = rule.proxyType || 'redirect';
    
    if (proxyType === 'redirect') {
        if (!rule.targetDomain || !rule.targetDomain.trim()) {
            showToast('请输入目标代理域名', 'error');
            return false;
        }
        
        // 验证域名格式
        if (rule.domain && rule.domain.trim() && !isValidDomain(rule.domain.trim())) {
            showToast('拦截域名格式不正确', 'error');
            return false;
        }
        
        if (!isValidDomain(rule.targetDomain.trim())) {
            showToast('目标代理域名格式不正确', 'error');
            return false;
        }
    } else if (proxyType === 'response') {
        if (!rule.responseContent || !rule.responseContent.trim()) {
            showToast('请输入响应内容', 'error');
            return false;
        }
        
        // 验证JSON格式
        try {
            JSON.parse(rule.responseContent.trim());
        } catch (e) {
            showToast('响应内容必须是有效的JSON格式', 'error');
            return false;
        }
        
        // 验证域名格式
        if (rule.domain && rule.domain.trim() && !isValidDomain(rule.domain.trim())) {
            showToast('拦截域名格式不正确', 'error');
            return false;
        }
    }
    
    console.log('✅ [RULE-VALIDATION] 规则验证通过:', rule.name);
    return true;
}

// 验证域名
function isValidDomain(domain) {
    // 移除协议前缀
    const cleanDomain = domain.replace(/^https?:\/\//, '');
    const domainRegex = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;
    return domainRegex.test(cleanDomain);
}

// 添加规则
async function addRule(rule) {
    try {
        const response = await sendMessage({ action: 'addRule', rule }, 10000);
        currentRules = response.rules;
        updateRulesDisplay();
        updateStatus();
    } catch (error) {
        console.error('添加规则失败:', error);
        throw error;
    }
}

// 编辑规则
async function editRule(rule) {
    try {
        console.log('📋 [EDIT-RULE] 发送编辑规则请求:', rule);
        const response = await sendMessage({ action: 'editRule', rule }, 10000);
        currentRules = response.rules;
        updateRulesDisplay();
        updateStatus();
        console.log('✅ [EDIT-RULE] 规则编辑成功');
    } catch (error) {
        console.error('❌ [EDIT-RULE] 编辑规则失败:', error);
        throw error;
    }
}

// 删除规则
async function deleteRule(ruleId) {
    return new Promise((resolve, reject) => {
        console.log('🗑️ [DELETE-RULE] 发送删除规则请求, ID:', ruleId);
        chrome.runtime.sendMessage({ action: 'deleteRule', ruleId }, (response) => {
            if (chrome.runtime.lastError) {
                console.error('❌ [DELETE-RULE] Chrome运行时错误:', chrome.runtime.lastError.message);
                reject(new Error(chrome.runtime.lastError.message));
                return;
            }
            
            if (response && response.success) {
                console.log('✅ [DELETE-RULE] 删除成功，更新本地数据');
                currentRules = response.rules;
                // 强制重新渲染规则列表
                updateRulesDisplay();
                updateStatus();
                console.log('✅ [DELETE-RULE] UI已更新');
                resolve();
            } else {
                const errorMsg = response ? response.error : '未知错误';
                console.error('❌ [DELETE-RULE] 操作失败:', errorMsg);
                reject(new Error(errorMsg || '删除规则失败'));
            }
        });
    });
}

// 切换规则状态 - 这是关键的修复函数！
async function toggleRule(ruleId) {
    return new Promise((resolve, reject) => {
        console.log('🔄 [TOGGLE-RULE] 发送切换规则请求, ID:', ruleId);
        chrome.runtime.sendMessage({ action: 'toggleRule', ruleId }, (response) => {
            if (chrome.runtime.lastError) {
                console.error('❌ [TOGGLE-RULE] Chrome运行时错误:', chrome.runtime.lastError.message);
                reject(new Error(chrome.runtime.lastError.message));
                return;
            }
            
            if (response && response.success) {
                console.log('✅ [TOGGLE-RULE] 切换成功，更新本地数据');
                currentRules = response.rules;
                // 先更新数据，再重新渲染UI
                console.log('🔄 [TOGGLE-RULE] 开始重新渲染UI...');
                updateRulesDisplay();
                updateStatus();
                console.log('✅ [TOGGLE-RULE] UI已更新');
                resolve();
            } else {
                const errorMsg = response ? response.error : '未知错误';
                console.error('❌ [TOGGLE-RULE] 操作失败:', errorMsg);
                reject(new Error(errorMsg || '切换规则状态失败'));
            }
        });
    });
}

// 更新规则显示
function updateRulesDisplay() {
    const rulesList = document.getElementById('rulesList');
    const noRules = document.getElementById('noRules');
    const rulesCount = document.getElementById('rulesCount');
    
    // 更新计数
    rulesCount.textContent = currentRules.length;
    
    if (currentRules.length === 0) {
        noRules.style.display = 'block';
        rulesList.innerHTML = '';
        rulesList.appendChild(noRules);
        return;
    }
    
    noRules.style.display = 'none';
    rulesList.innerHTML = '';
    
    currentRules.forEach(rule => {
        const ruleElement = createRuleElement(rule);
        rulesList.appendChild(ruleElement);
    });
}

// 创建规则元素
function createRuleElement(rule) {
    console.log('📝 [CREATE-ELEMENT] 开始创建规则元素, 规则ID:', rule.id, '名称:', rule.name);
    
    const ruleDiv = document.createElement('div');
    ruleDiv.className = `rule-item ${rule.enabled ? '' : 'disabled'}`;
    
    // 确定代理类型和显示内容
    const proxyType = rule.proxyType || 'redirect';
    const proxyTypeText = proxyType === 'redirect' ? '重定向代理' : '自定义响应';
    
    let targetInfo = '';
    if (proxyType === 'redirect') {
        targetInfo = `<div><strong>代理到:</strong> ${escapeHtml(rule.targetDomain || '未设置')}</div>`;
    } else {
        const responsePreview = rule.responseContent ? 
            (rule.responseContent.length > 50 ? rule.responseContent.substring(0, 50) + '...' : rule.responseContent) : 
            '未设置';
        targetInfo = `<div><strong>响应内容:</strong> ${escapeHtml(responsePreview)}</div>`;
    }
    
    ruleDiv.innerHTML = `
        <div class="rule-header">
            <div class="rule-name">${escapeHtml(rule.name)}</div>
            <div class="rule-actions">
                <button class="btn btn-edit edit-btn" data-rule-id="${rule.id}">编辑</button>
                <button class="btn btn-secondary toggle-btn" data-rule-id="${rule.id}">
                    ${rule.enabled ? '禁用' : '启用'}
                </button>
                <button class="btn btn-danger delete-btn" data-rule-id="${rule.id}">删除</button>
            </div>
        </div>
        <div class="rule-details">
            <div><strong>代理类型:</strong> ${escapeHtml(proxyTypeText)}</div>
            <div><strong>拦截域名:</strong> ${escapeHtml(rule.domain || '未设置')}</div>
            <div><strong>拦截路径:</strong> ${escapeHtml(rule.path || '未设置')}</div>
            ${targetInfo}
            <div><strong>创建时间:</strong> ${formatDate(rule.createdAt)}</div>
        </div>
    `;
    
    // 绑定编辑按钮事件
    const editBtn = ruleDiv.querySelector('.edit-btn');
    if (editBtn) {
        editBtn.addEventListener('click', () => {
            console.log('📋 [UI-ACTION] 用户点击编辑规则按钮, 规则ID:', rule.id);
            openEditModal(rule);
        });
    }
    
    // 绑定切换按钮事件 - 这是核心修复！
    const toggleBtn = ruleDiv.querySelector('.toggle-btn');
    if (toggleBtn) {
        toggleBtn.addEventListener('click', async (event) => {
            event.stopPropagation();
            event.preventDefault();
            
            console.log('🔄 [UI-ACTION] 用户点击切换规则状态按钮, 规则ID:', rule.id);
            
            // 立即显示处理状态
            const originalText = toggleBtn.textContent;
            toggleBtn.textContent = '处理中...';
            toggleBtn.disabled = true;
            
            try {
                await toggleRule(rule.id);
                console.log('✅ [UI-ACTION] 规则状态切换成功, 规则ID:', rule.id);
                showToast('规则状态已更新', 'success');
                
                // 强制刷新页面以确保UI同步
                setTimeout(() => {
                    window.location.reload();
                }, 500);
                
            } catch (error) {
                console.error('❌ [UI-ACTION] 切换规则状态失败:', error);
                showToast('操作失败: ' + error.message, 'error');
                
                // 恢复按钮状态
                toggleBtn.textContent = originalText;
                toggleBtn.disabled = false;
            }
        });
    }
    
    // 绑定删除按钮事件
    const deleteBtn = ruleDiv.querySelector('.delete-btn');
    if (deleteBtn) {
        deleteBtn.addEventListener('click', async () => {
            if (confirm(`确定要删除规则 "${rule.name}" 吗？`)) {
                console.log('🗑️ [UI-ACTION] 用户确认删除规则, 规则ID:', rule.id);
                try {
                    await deleteRule(rule.id);
                    showToast('规则删除成功', 'success');
                } catch (error) {
                    console.error('❌ [UI-ACTION] 删除规则失败:', error);
                    showToast('删除失败: ' + error.message, 'error');
                }
            }
        });
    }
    
    console.log('✅ [CREATE-ELEMENT] 规则元素创建完成，事件已绑定');
    return ruleDiv;
}

// 更新状态
function updateStatus() {
    const statusText = document.getElementById('statusText');
    const statusIndicator = document.getElementById('statusIndicator');
    
    const enabledRules = currentRules.filter(rule => rule.enabled).length;
    
    if (enabledRules > 0) {
        statusText.textContent = `已启用 ${enabledRules} 条规则`;
        statusIndicator.className = 'status-indicator';
    } else {
        statusText.textContent = '无活动规则';
        statusIndicator.className = 'status-indicator disabled';
    }
}

// 导出规则
function exportRules() {
    try {
        const dataStr = JSON.stringify(currentRules, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });
        
        const link = document.createElement('a');
        link.href = URL.createObjectURL(dataBlob);
        link.download = `proxy-rules-${new Date().toISOString().split('T')[0]}.json`;
        link.click();
        
        showToast('配置已导出', 'success');
    } catch (error) {
        showToast('导出失败: ' + error.message, 'error');
    }
}

// 处理导入规则
async function handleImportRules(e) {
    const file = e.target.files[0];
    if (!file) return;
    
    try {
        const text = await file.text();
        const importedRules = JSON.parse(text);
        
        if (!Array.isArray(importedRules)) {
            throw new Error('导入的文件格式不正确');
        }
        
        // 验证规则格式
        for (const rule of importedRules) {
            if (!rule.name || !rule.targetDomain || ((!rule.domain && !rule.path))) {
                throw new Error('导入的规则格式不完整');
            }
        }
        
        // 保存规则
        await saveRules(importedRules);
        showToast(`成功导入 ${importedRules.length} 条规则`, 'success');
        
    } catch (error) {
        showToast('导入失败: ' + error.message, 'error');
    }
    
    // 重置文件输入
    e.target.value = '';
}

// 保存规则
async function saveRules(rules) {
    return new Promise((resolve, reject) => {
        chrome.runtime.sendMessage({ action: 'saveRules', rules }, (response) => {
            if (chrome.runtime.lastError) {
                reject(new Error(chrome.runtime.lastError.message));
                return;
            }
            
            if (response.success) {
                currentRules = rules;
                updateRulesDisplay();
                updateStatus();
                resolve();
            } else {
                reject(new Error(response.error || '保存规则失败'));
            }
        });
    });
}

// 显示消息提示
function showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast ${type} show`;
    
    setTimeout(() => {
        toast.className = 'toast';
    }, 3000);
}

// 转义HTML
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// 格式化日期
function formatDate(dateString) {
    if (!dateString) return '未知';
    
    try {
        const date = new Date(dateString);
        return date.toLocaleString('zh-CN');
    } catch {
        return '无效日期';
    }
}

// 错误处理
window.addEventListener('error', (e) => {
    console.error('弹窗错误:', e.error);
    showToast('发生未知错误', 'error');
});

console.log('弹窗脚本已加载');