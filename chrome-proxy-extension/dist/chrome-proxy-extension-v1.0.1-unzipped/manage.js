// manage.js - 规则管理页面逻辑

// 全局变量
let allRules = [];
let filteredRules = [];
let currentPage = 1;
let pageSize = 20;
let isEditing = false;
let editingRuleId = null;

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', async () => {
    console.log('🚀 [MANAGE-PAGE] 管理页面加载完成');
    await initializePage();
    bindEvents();
});

// 初始化页面
async function initializePage() {
    try {
        console.log('🔄 [MANAGE-PAGE] 开始初始化管理页面');
        await loadRules();
        updateDisplay();
        updateStats();
        console.log('✅ [MANAGE-PAGE] 管理页面初始化完成');
    } catch (error) {
        console.error('❌ [MANAGE-PAGE] 初始化失败:', error);
        showToast('页面初始化失败: ' + error.message, 'error');
    }
}

// 绑定事件
function bindEvents() {
    // 搜索功能
    document.getElementById('searchInput').addEventListener('input', handleSearch);
    document.getElementById('searchBtn').addEventListener('click', handleSearch);
    document.getElementById('clearSearchBtn').addEventListener('click', clearSearch);
    
    // 工具栏按钮
    document.getElementById('addRuleBtn').addEventListener('click', () => openRuleModal());
    document.getElementById('exportRulesBtn').addEventListener('click', exportRules);
    document.getElementById('importRulesBtn').addEventListener('click', () => {
        document.getElementById('importFileInput').click();
    });
    document.getElementById('importFileInput').addEventListener('change', handleImportRules);
    
    // 空状态按钮（加入空值检查）
    const emptyStateAddBtn = document.getElementById('emptyStateAddBtn');
    const noResultsClearBtn = document.getElementById('noResultsClearBtn');
    
    if (emptyStateAddBtn) {
        emptyStateAddBtn.addEventListener('click', () => {
            console.log('📋 [EMPTY-STATE] 用户点击空状态添加按钮');
            openRuleModal();
        });
    }
    
    if (noResultsClearBtn) {
        noResultsClearBtn.addEventListener('click', () => {
            console.log('🔍 [NO-RESULTS] 用户点击清除搜索按钮');
            clearSearch();
        });
    }
    
    // 分页控件
    document.getElementById('prevPageBtn').addEventListener('click', () => changePage(currentPage - 1));
    document.getElementById('nextPageBtn').addEventListener('click', () => changePage(currentPage + 1));
    document.getElementById('pageSizeSelect').addEventListener('change', handlePageSizeChange);
    
    // 模态框控制
    document.querySelectorAll('.close').forEach(closeBtn => {
        closeBtn.addEventListener('click', closeModals);
    });
    document.querySelectorAll('.cancel-btn').forEach(cancelBtn => {
        cancelBtn.addEventListener('click', closeModals);
    });
    
    // 规则表单
    document.getElementById('ruleForm').addEventListener('submit', handleRuleSubmit);
    document.querySelectorAll('input[name="proxyType"]').forEach(radio => {
        radio.addEventListener('change', toggleProxyTypeFields);
    });
    
    // 删除确认
    document.getElementById('confirmDeleteBtn').addEventListener('click', confirmDelete);
    
    // 点击模态框外部关闭
    window.addEventListener('click', (e) => {
        const ruleModal = document.getElementById('ruleModal');
        const deleteModal = document.getElementById('deleteModal');
        if (e.target === ruleModal || e.target === deleteModal) {
            closeModals();
        }
    });
    
    // 使用事件委托处理动态按钮（包括空状态按钮）
    document.addEventListener('click', (e) => {
        // 空状态添加按钮
        if (e.target.id === 'emptyStateAddBtn') {
            console.log('📋 [EMPTY-STATE] 用户点击空状态添加按钮');
            openRuleModal();
            return;
        }
        
        // 无结果清除按钮
        if (e.target.id === 'noResultsClearBtn') {
            console.log('🔍 [NO-RESULTS] 用户点击清除搜索按钮');
            clearSearch();
            return;
        }
    });
    
    console.log('✅ [MANAGE-PAGE] 事件绑定完成');
}

// 加载规则
async function loadRules() {
    try {
        console.log('📥 [MANAGE-PAGE] 正在加载规则数据');
        const response = await sendMessage({ action: 'getRules' });
        allRules = response.rules || [];
        filteredRules = [...allRules];
        console.log(`✅ [MANAGE-PAGE] 成功加载 ${allRules.length} 条规则`);
    } catch (error) {
        console.error('❌ [MANAGE-PAGE] 加载规则失败:', error);
        throw error;
    }
}

// 通用消息发送函数
async function sendMessage(message, timeout = 5000) {
    return new Promise((resolve, reject) => {
        const timeoutId = setTimeout(() => {
            reject(new Error('请求超时'));
        }, timeout);
        
        chrome.runtime.sendMessage(message, (response) => {
            clearTimeout(timeoutId);
            
            if (chrome.runtime.lastError) {
                reject(new Error('插件连接失败: ' + chrome.runtime.lastError.message));
                return;
            }
            
            if (!response) {
                reject(new Error('未收到后台响应'));
                return;
            }
            
            if (response.success) {
                resolve(response);
            } else {
                reject(new Error(response.error || '操作失败'));
            }
        });
    });
}

// 处理搜索
function handleSearch() {
    const searchTerm = document.getElementById('searchInput').value.trim().toLowerCase();
    console.log('🔍 [SEARCH] 搜索关键词:', searchTerm);
    
    if (!searchTerm) {
        filteredRules = [...allRules];
    } else {
        filteredRules = allRules.filter(rule => {
            return rule.name.toLowerCase().includes(searchTerm) ||
                   (rule.domain && rule.domain.toLowerCase().includes(searchTerm)) ||
                   (rule.path && rule.path.toLowerCase().includes(searchTerm)) ||
                   (rule.targetDomain && rule.targetDomain.toLowerCase().includes(searchTerm));
        });
    }
    
    currentPage = 1;
    updateDisplay();
    updateStats();
    console.log(`🔍 [SEARCH] 搜索结果: ${filteredRules.length} 条`);
}

// 清除搜索
function clearSearch() {
    document.getElementById('searchInput').value = '';
    filteredRules = [...allRules];
    currentPage = 1;
    updateDisplay();
    updateStats();
    console.log('🔍 [SEARCH] 已清除搜索');
}

// 更新显示
function updateDisplay() {
    updateRulesGrid();
    updatePagination();
}

// 更新规则网格
function updateRulesGrid() {
    const rulesGrid = document.getElementById('rulesGrid');
    const emptyState = document.getElementById('emptyState');
    const noSearchResults = document.getElementById('noSearchResults');
    const searchTerm = document.getElementById('searchInput').value.trim();
    
    // 隐藏所有状态
    emptyState.style.display = 'none';
    noSearchResults.style.display = 'none';
    
    if (filteredRules.length === 0) {
        rulesGrid.innerHTML = '';
        if (searchTerm) {
            noSearchResults.style.display = 'block';
        } else {
            emptyState.style.display = 'block';
        }
        return;
    }
    
    // 计算分页
    const startIndex = (currentPage - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    const pageRules = filteredRules.slice(startIndex, endIndex);
    
    // 生成规则卡片
    rulesGrid.innerHTML = pageRules.map(rule => createRuleCard(rule)).join('');
    
    // 绑定事件
    bindRuleCardEvents();
    
    console.log(`📊 [DISPLAY] 显示第 ${currentPage} 页，共 ${pageRules.length} 条规则`);
}

// 绑定规则卡片事件
function bindRuleCardEvents() {
    // 编辑按钮
    const editBtns = document.querySelectorAll('.edit-rule-btn');
    console.log(`🔍 [EVENTS] 找到 ${editBtns.length} 个编辑按钮`);
    editBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const ruleId = parseInt(e.target.dataset.ruleId);
            console.log('📝 [EDIT] 用户点击编辑按钮, 规则ID:', ruleId);
            editRule(ruleId);
        });
    });
    
    // 切换按钮
    const toggleBtns = document.querySelectorAll('.toggle-rule-btn');
    console.log(`🔍 [EVENTS] 找到 ${toggleBtns.length} 个切换按钮`);
    toggleBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const ruleId = parseInt(e.target.dataset.ruleId);
            console.log('🔄 [TOGGLE] 用户点击切换按钮, 规则ID:', ruleId);
            toggleRule(ruleId);
        });
    });
    
    // 删除按钮
    const deleteBtns = document.querySelectorAll('.delete-rule-btn');
    console.log(`🔍 [EVENTS] 找到 ${deleteBtns.length} 个删除按钮`);
    deleteBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const ruleId = parseInt(e.target.dataset.ruleId);
            const ruleName = e.target.dataset.ruleName;
            console.log('🗑️ [DELETE] 用户点击删除按钮, 规则ID:', ruleId, '名称:', ruleName);
            deleteRule(ruleId, ruleName);
        });
    });
    
    console.log('✅ [EVENTS] 规则卡片事件绑定完成');
}

// 创建规则卡片
function createRuleCard(rule) {
    const proxyType = rule.proxyType || 'redirect';
    const proxyTypeText = proxyType === 'redirect' ? '重定向' : '自定义响应';
    const proxyTypeClass = proxyType;
    
    let targetInfo = '';
    if (proxyType === 'redirect') {
        targetInfo = escapeHtml(rule.targetDomain || '未设置');
    } else {
        const preview = rule.responseContent ? 
            (rule.responseContent.length > 50 ? rule.responseContent.substring(0, 50) + '...' : rule.responseContent) : 
            '未设置';
        targetInfo = escapeHtml(preview);
    }
    
    return `
        <div class="rule-card ${rule.enabled ? '' : 'disabled'}" data-rule-id="${rule.id}">
            <div class="rule-header">
                <div>
                    <div class="rule-name">${escapeHtml(rule.name)}</div>
                    <div class="rule-type ${proxyTypeClass}">${proxyTypeText}</div>
                </div>
                <div class="rule-actions">
                    <button class="btn btn-secondary edit-rule-btn" data-rule-id="${rule.id}">编辑</button>
                    <button class="btn btn-secondary toggle-rule-btn" data-rule-id="${rule.id}">
                        ${rule.enabled ? '禁用' : '启用'}
                    </button>
                    <button class="btn btn-danger delete-rule-btn" data-rule-id="${rule.id}" data-rule-name="${escapeHtml(rule.name)}">删除</button>
                </div>
            </div>
            <div class="rule-details">
                <div class="rule-detail-item">
                    <span class="rule-detail-label">拦截域名:</span>
                    <span class="rule-detail-value ${rule.domain ? '' : 'empty'}">
                        ${rule.domain ? escapeHtml(rule.domain) : '未设置'}
                    </span>
                </div>
                <div class="rule-detail-item">
                    <span class="rule-detail-label">拦截路径:</span>
                    <span class="rule-detail-value ${rule.path ? '' : 'empty'}">
                        ${rule.path ? escapeHtml(rule.path) : '未设置'}
                    </span>
                </div>
                <div class="rule-detail-item">
                    <span class="rule-detail-label">${proxyType === 'redirect' ? '代理到' : '响应内容'}:</span>
                    <span class="rule-detail-value">${targetInfo}</span>
                </div>
            </div>
            <div class="rule-footer">
                <div class="rule-status ${rule.enabled ? 'enabled' : 'disabled'}">
                    <div class="status-dot ${rule.enabled ? 'enabled' : 'disabled'}"></div>
                    ${rule.enabled ? '已启用' : '已禁用'}
                </div>
                <div class="rule-created">
                    创建于 ${formatDate(rule.createdAt)}
                </div>
            </div>
        </div>
    `;
}

// 更新分页
function updatePagination() {
    const totalRules = filteredRules.length;
    const totalPages = Math.ceil(totalRules / pageSize);
    
    // 更新分页信息
    const startIndex = (currentPage - 1) * pageSize + 1;
    const endIndex = Math.min(currentPage * pageSize, totalRules);
    document.getElementById('paginationInfo').textContent = 
        totalRules > 0 ? `显示第 ${startIndex}-${endIndex} 条，共 ${totalRules} 条结果` : '暂无数据';
    
    // 更新分页控件
    document.getElementById('prevPageBtn').disabled = currentPage <= 1;
    document.getElementById('nextPageBtn').disabled = currentPage >= totalPages;
    
    // 生成页码
    const pageNumbers = document.getElementById('pageNumbers');
    pageNumbers.innerHTML = '';
    
    if (totalPages > 0) {
        const startPage = Math.max(1, currentPage - 2);
        const endPage = Math.min(totalPages, currentPage + 2);
        
        for (let i = startPage; i <= endPage; i++) {
            const pageBtn = document.createElement('div');
            pageBtn.className = `page-number ${i === currentPage ? 'active' : ''}`;
            pageBtn.textContent = i;
            pageBtn.dataset.page = i;
            pageBtn.addEventListener('click', () => changePage(i));
            pageNumbers.appendChild(pageBtn);
        }
    }
    
    // 显示/隐藏分页容器
    const paginationContainer = document.getElementById('paginationContainer');
    paginationContainer.style.display = totalRules > 0 ? 'flex' : 'none';
}

// 更新统计信息
function updateStats() {
    const totalRules = allRules.length;
    const enabledRules = allRules.filter(rule => rule.enabled).length;
    const disabledRules = totalRules - enabledRules;
    const searchResults = filteredRules.length;
    
    document.getElementById('totalRulesCount').textContent = totalRules;
    document.getElementById('enabledRulesCount').textContent = enabledRules;
    document.getElementById('disabledRulesCount').textContent = disabledRules;
    document.getElementById('searchResultsCount').textContent = searchResults;
    
    // 更新状态指示器
    const statusText = document.getElementById('statusText');
    const statusIndicator = document.getElementById('statusIndicator');
    
    if (enabledRules > 0) {
        statusText.textContent = `插件已启用 (${enabledRules} 条规则生效)`;
        statusIndicator.style.background = '#4caf50';
    } else {
        statusText.textContent = '插件已启用 (无活动规则)';
        statusIndicator.style.background = '#f44336';
    }
}

// 切换页面
function changePage(newPage) {
    const totalPages = Math.ceil(filteredRules.length / pageSize);
    if (newPage >= 1 && newPage <= totalPages) {
        currentPage = newPage;
        updateDisplay();
        console.log(`📄 [PAGINATION] 切换到第 ${currentPage} 页`);
    }
}

// 处理每页大小变更
function handlePageSizeChange() {
    pageSize = parseInt(document.getElementById('pageSizeSelect').value);
    currentPage = 1;
    updateDisplay();
    console.log(`📄 [PAGINATION] 每页显示 ${pageSize} 条`);
}

// 打开规则模态框
function openRuleModal(rule = null) {
    isEditing = !!rule;
    editingRuleId = rule ? rule.id : null;
    
    const modal = document.getElementById('ruleModal');
    const modalTitle = document.getElementById('modalTitle');
    const form = document.getElementById('ruleForm');
    
    if (isEditing) {
        modalTitle.textContent = '编辑规则';
        fillFormWithRule(rule);
        console.log('📝 [MODAL] 打开编辑规则模态框, 规则ID:', rule.id);
    } else {
        modalTitle.textContent = '添加新规则';
        form.reset();
        document.getElementById('enableRule').checked = true;
        document.querySelector('input[name="proxyType"][value="redirect"]').checked = true;
        toggleProxyTypeFields();
        console.log('📝 [MODAL] 打开添加规则模态框');
    }
    
    modal.style.display = 'block';
}

// 填充表单数据
function fillFormWithRule(rule) {
    document.getElementById('ruleId').value = rule.id;
    document.getElementById('ruleName').value = rule.name;
    document.getElementById('domain').value = rule.domain || '';
    document.getElementById('path').value = rule.path || '';
    document.getElementById('enableRule').checked = rule.enabled;
    
    const proxyType = rule.proxyType || 'redirect';
    document.querySelector(`input[name="proxyType"][value="${proxyType}"]`).checked = true;
    
    if (proxyType === 'redirect') {
        document.getElementById('targetDomain').value = rule.targetDomain || '';
        document.getElementById('responseContent').value = '';
    } else {
        document.getElementById('targetDomain').value = '';
        document.getElementById('responseContent').value = rule.responseContent || '';
    }
    
    toggleProxyTypeFields();
}

// 切换代理类型字段显示
function toggleProxyTypeFields() {
    const proxyType = document.querySelector('input[name="proxyType"]:checked').value;
    const targetDomainGroup = document.getElementById('targetDomainGroup');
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

// 处理规则表单提交
async function handleRuleSubmit(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const proxyType = formData.get('proxyType') || 'redirect';
    
    const rule = {
        name: formData.get('ruleName').trim(),
        domain: formData.get('domain').trim(),
        path: formData.get('path').trim(),
        proxyType: proxyType,
        enabled: document.getElementById('enableRule').checked
    };
    
    if (proxyType === 'redirect') {
        rule.targetDomain = formData.get('targetDomain').trim();
        rule.responseContent = '';
    } else {
        rule.targetDomain = '';
        rule.responseContent = formData.get('responseContent').trim();
    }
    
    if (isEditing) {
        rule.id = parseInt(formData.get('ruleId'));
    }
    
    console.log(`📝 [FORM] ${isEditing ? '编辑' : '添加'}规则:`, rule);
    
    // 验证规则
    if (!validateRule(rule, isEditing)) {
        return;
    }
    
    try {
        const action = isEditing ? 'editRule' : 'addRule';
        const response = await sendMessage({ action, rule });
        
        allRules = response.rules;
        handleSearch(); // 重新应用搜索过滤
        updateStats();
        closeModals();
        
        showToast(`规则${isEditing ? '编辑' : '添加'}成功`, 'success');
        console.log(`✅ [FORM] 规则${isEditing ? '编辑' : '添加'}成功`);
    } catch (error) {
        console.error(`❌ [FORM] 规则${isEditing ? '编辑' : '添加'}失败:`, error);
        showToast(`规则${isEditing ? '编辑' : '添加'}失败: ` + error.message, 'error');
    }
}

// 验证规则 - 复用popup.js中的逻辑
function validateRule(rule, isEdit = false) {
    if (!rule.name || !rule.name.trim()) {
        showToast('请输入规则名称', 'error');
        return false;
    }
    
    // 检查规则名称是否重复
    const duplicateRule = allRules.find(existingRule => {
        if (isEdit && rule.id && existingRule.id === rule.id) {
            return false;
        }
        return existingRule.name.trim().toLowerCase() === rule.name.trim().toLowerCase();
    });
    
    if (duplicateRule) {
        showToast(`规则名称 "${rule.name.trim()}" 已存在，请使用不同的名称`, 'error');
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
    
    return true;
}

// 验证域名格式
function isValidDomain(domain) {
    const cleanDomain = domain.replace(/^https?:\/\//, '');
    const domainRegex = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;
    return domainRegex.test(cleanDomain);
}

// 编辑规则
function editRule(ruleId) {
    const rule = allRules.find(r => r.id === ruleId);
    if (rule) {
        openRuleModal(rule);
    }
}

// 切换规则状态
async function toggleRule(ruleId) {
    try {
        console.log('🔄 [TOGGLE] 切换规则状态, ID:', ruleId);
        const response = await sendMessage({ action: 'toggleRule', ruleId });
        allRules = response.rules;
        handleSearch(); // 重新应用搜索过滤
        updateStats();
        showToast('规则状态已更新', 'success');
        console.log('✅ [TOGGLE] 规则状态切换成功');
    } catch (error) {
        console.error('❌ [TOGGLE] 切换规则状态失败:', error);
        showToast('切换规则状态失败: ' + error.message, 'error');
    }
}

// 删除规则
function deleteRule(ruleId, ruleName) {
    document.getElementById('deleteRuleName').textContent = ruleName;
    document.getElementById('deleteModal').style.display = 'block';
    editingRuleId = ruleId;
    console.log('🗑️ [DELETE] 确认删除规则:', ruleName);
}

// 确认删除
async function confirmDelete() {
    if (!editingRuleId) return;
    
    try {
        console.log('🗑️ [DELETE] 执行删除规则, ID:', editingRuleId);
        const response = await sendMessage({ action: 'deleteRule', ruleId: editingRuleId });
        allRules = response.rules;
        handleSearch(); // 重新应用搜索过滤
        updateStats();
        closeModals();
        showToast('规则已删除', 'success');
        console.log('✅ [DELETE] 规则删除成功');
    } catch (error) {
        console.error('❌ [DELETE] 删除规则失败:', error);
        showToast('删除规则失败: ' + error.message, 'error');
    }
}

// 导出规则
function exportRules() {
    try {
        const dataStr = JSON.stringify(allRules, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });
        
        const link = document.createElement('a');
        link.href = URL.createObjectURL(dataBlob);
        link.download = `proxy-rules-${new Date().toISOString().split('T')[0]}.json`;
        link.click();
        
        showToast('规则已导出', 'success');
        console.log('📤 [EXPORT] 规则导出成功');
    } catch (error) {
        console.error('❌ [EXPORT] 导出失败:', error);
        showToast('导出失败: ' + error.message, 'error');
    }
}

// 处理导入规则
async function handleImportRules(e) {
    const file = e.target.files[0];
    if (!file) return;
    
    try {
        console.log('📥 [IMPORT] 开始导入规则文件:', file.name);
        const text = await file.text();
        const importedRules = JSON.parse(text);
        
        if (!Array.isArray(importedRules)) {
            throw new Error('导入的文件格式不正确');
        }
        
        // 验证规则格式
        for (const rule of importedRules) {
            if (!rule.name || ((!rule.domain && !rule.path))) {
                throw new Error('导入的规则格式不完整');
            }
        }
        
        // 保存规则
        const response = await sendMessage({ action: 'saveRules', rules: importedRules });
        allRules = importedRules;
        handleSearch(); // 重新应用搜索过滤
        updateStats();
        
        showToast(`成功导入 ${importedRules.length} 条规则`, 'success');
        console.log(`✅ [IMPORT] 导入成功: ${importedRules.length} 条规则`);
    } catch (error) {
        console.error('❌ [IMPORT] 导入失败:', error);
        showToast('导入失败: ' + error.message, 'error');
    }
    
    // 重置文件输入
    e.target.value = '';
}

// 关闭模态框
function closeModals() {
    document.getElementById('ruleModal').style.display = 'none';
    document.getElementById('deleteModal').style.display = 'none';
    editingRuleId = null;
    isEditing = false;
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
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// 格式化日期
function formatDate(dateString) {
    if (!dateString) return '未知';
    
    try {
        const date = new Date(dateString);
        return date.toLocaleString('zh-CN', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });
    } catch {
        return '无效日期';
    }
}

console.log('✅ [MANAGE-PAGE] 管理页面脚本加载完成');