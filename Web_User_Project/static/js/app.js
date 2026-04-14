/**
 * Основной JavaScript приложения
 * Интеграция МойСклад + Честный ЗНАК
 */

// ============================================================
// Утилиты
// ============================================================

const App = {
    // Показать toast уведомление
    toast(message, type = 'info') {
        const container = document.getElementById('toastContainer');
        if (!container) return;
        
        const icons = {
            success: 'check-circle-fill',
            danger: 'exclamation-triangle-fill',
            warning: 'exclamation-circle-fill',
            info: 'info-circle-fill'
        };

        const toast = document.createElement('div');
        toast.className = `toast align-items-center text-bg-${type} border-0 show`;
        toast.setAttribute('role', 'alert');
        toast.innerHTML = `
            <div class="d-flex">
                <div class="toast-body">
                    <i class="bi bi-${icons[type] || icons.info} me-2"></i>
                    ${message}
                </div>
                <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
            </div>
        `;
        
        container.appendChild(toast);
        setTimeout(() => toast.remove(), 4000);
    },

    // Форматирование даты
    formatDate(dateStr) {
        if (!dateStr) return '—';
        const d = new Date(dateStr);
        return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
    },

    formatDateTime(dateStr) {
        if (!dateStr) return '—';
        const d = new Date(dateStr);
        return d.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    },

    // Форматирование числа
    formatNumber(num) {
        if (num === null || num === undefined) return '0';
        return new Intl.NumberFormat('ru-RU').format(num);
    },

    formatPrice(price) {
        if (!price) return '0';
        return new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB' }).format(price / 100);
    },

    // API запросы
    async api(endpoint, options = {}) {
        const url = endpoint.startsWith('http') ? endpoint : `/api/ms/${endpoint}`;
        const config = {
            headers: { 'Content-Type': 'application/json' },
            ...options
        };
        
        if (options.body && typeof options.body === 'object') {
            config.body = JSON.stringify(options.body);
        }

        try {
            const response = await fetch(url, config);
            
            if (response.status === 401) {
                window.location.href = '/login';
                return null;
            }

            const data = await response.json();
            
            if (!response.ok) {
                throw new Error(data.error || 'Ошибка запроса');
            }
            
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    // Загрузка данных с кэшированием
    async load(endpoint, cacheKey) {
        if (cacheKey) {
            const cached = sessionStorage.getItem(cacheKey);
            if (cached) {
                try {
                    return JSON.parse(cached);
                } catch (e) {}
            }
        }

        const data = await this.api(endpoint);
        
        if (cacheKey && data) {
            sessionStorage.setItem(cacheKey, JSON.stringify(data));
        }
        
        return data;
    },

    // Очистка кэша
    clearCache() {
        sessionStorage.clear();
    },

    // Загрузка списка (с пагинацией)
    async loadList(endpoint, params = {}) {
        const searchParams = new URLSearchParams({ limit: 100, ...params });
        return this.api(`${endpoint}?${searchParams}`);
    },

    // Получить name из meta/href
    getNameFromMeta(meta) {
        if (!meta) return '—';
        if (meta.href) {
            // Можно загрузить полное имя, но пока возвращаем заглушку
            return meta.name || meta.href.split('/').pop() || '—';
        }
        return meta.name || '—';
    },

    // Статус документа
    getStatusBadge(state) {
        const states = {
            'NEW': { class: 'badge-info', text: 'Новый' },
            'POSTED': { class: 'badge-success', text: 'Проведён' },
            'DRAFT': { class: 'badge-secondary', text: 'Черновик' },
            'AWAITING_APPROVAL': { class: 'badge-warning', text: 'На согласовании' },
            'APPROVED': { class: 'badge-success', text: 'Утверждён' }
        };
        
        const status = state ? states[state.name] || states[state] : null;
        if (!status) return '<span class="badge badge-info">Новый</span>';
        return `<span class="badge ${status.class}">${status.text}</span>`;
    }
};

// ============================================================
// Боковая панель
// ============================================================

document.addEventListener('DOMContentLoaded', function() {
    const sidebar = document.getElementById('sidebar');
    const sidebarToggle = document.getElementById('sidebarToggle');
    const sidebarClose = document.getElementById('sidebarClose');
    const sidebarOverlay = document.getElementById('sidebarOverlay');

    function openSidebar() {
        sidebar.classList.add('open');
        sidebarOverlay.classList.add('show');
        document.body.style.overflow = 'hidden';
    }

    function closeSidebar() {
        sidebar.classList.remove('open');
        sidebarOverlay.classList.remove('show');
        document.body.style.overflow = '';
    }

    if (sidebarToggle) sidebarToggle.addEventListener('click', openSidebar);
    if (sidebarClose) sidebarClose.addEventListener('click', closeSidebar);
    if (sidebarOverlay) sidebarOverlay.addEventListener('click', closeSidebar);

    // Закрытие при клике на ссылку (мобильный)
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', () => {
            if (window.innerWidth < 1024) {
                closeSidebar();
            }
        });
    });

    // Выход из системы
    const logoutBtn = document.querySelector('[href="/logout"]');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async function(e) {
            e.preventDefault();
            await fetch('/api/auth/logout', { method: 'POST' });
            window.location.href = '/login';
        });
    }
});

// ============================================================
// Утилиты для таблиц
// ============================================================

function createTableRow(cells) {
    const tr = document.createElement('tr');
    cells.forEach(cell => {
        const td = document.createElement('td');
        if (typeof cell === 'string') {
            td.innerHTML = cell;
        } else if (cell instanceof HTMLElement) {
            td.appendChild(cell);
        }
        tr.appendChild(td);
    });
    return tr;
}

function showLoading(tbody, colspan = 5) {
    tbody.innerHTML = `<tr><td colspan="${colspan}" class="text-center py-5">
        <div class="spinner"></div>
        <p class="text-muted mt-3 mb-0">Загрузка...</p>
    </td></tr>`;
}

function showEmpty(tbody, colspan = 5, message = 'Нет данных') {
    tbody.innerHTML = `<tr><td colspan="${colspan}" class="text-center py-5">
        <i class="bi bi-inbox" style="font-size: 32px; color: var(--text-muted);"></i>
        <p class="text-muted mt-2 mb-0">${message}</p>
    </td></tr>`;
}

function showError(tbody, colspan = 5, message = 'Ошибка загрузки') {
    tbody.innerHTML = `<tr><td colspan="${colspan}" class="text-center py-5">
        <i class="bi bi-exclamation-triangle" style="font-size: 32px; color: var(--danger);"></i>
        <p class="text-danger mt-2 mb-0">${message}</p>
        <button class="btn btn-sm btn-outline-primary mt-2" onclick="location.reload()">
            <i class="bi bi-arrow-clockwise"></i> Обновить
        </button>
    </td></tr>`;
}
