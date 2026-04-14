/**
 * Управление товарами
 */

let products = [];
let warehouses = [];

document.addEventListener('DOMContentLoaded', function() {
    loadProducts();
    loadWarehouses();

    // Обновление списка товаров
    document.getElementById('btn-load-products').addEventListener('click', loadProducts);

    // Применение фильтров
    document.getElementById('btn-apply-filters').addEventListener('click', applyFilters);

    // Сохранение товара
    document.getElementById('btn-save-product').addEventListener('click', saveProduct);

    // Перемещение товара
    document.getElementById('btn-move-product').addEventListener('click', moveProduct);

    // Загрузка фото
    document.getElementById('product-photo').addEventListener('change', handlePhotoUpload);
});

// Загрузка товаров
async function loadProducts() {
    const tbody = document.getElementById('products-table-body');
    tbody.innerHTML = '<tr><td colspan="8" class="text-center"><i class="bi bi-arrow-clockwise loading-spinner"></i> Загрузка...</td></tr>';

    try {
        const response = await fetch('/api/products');
        const data = await response.json();
        
        if (data && data.rows) {
            products = data.rows;
            displayProducts(products);
        } else {
            tbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted">Товаров нет</td></tr>';
        }
    } catch (error) {
        console.error('Ошибка загрузки товаров:', error);
        tbody.innerHTML = '<tr><td colspan="8" class="text-center text-danger">Ошибка загрузки</td></tr>';
    }
}

// Загрузка складов
async function loadWarehouses() {
    try {
        const response = await fetch('/api/warehouses');
        const data = await response.json();
        
        if (data && data.rows) {
            warehouses = data.rows;
            
            // Заполнение фильтра
            const select = document.getElementById('product-warehouse-filter');
            warehouses.forEach(wh => {
                const option = document.createElement('option');
                option.value = wh.id;
                option.textContent = wh.name;
                select.appendChild(option);
            });
        }
    } catch (error) {
        console.error('Ошибка загрузки складов:', error);
    }
}

// Отображение товаров
function displayProducts(productsToShow) {
    const tbody = document.getElementById('products-table-body');
    tbody.innerHTML = '';

    if (productsToShow.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted">Ничего не найдено</td></tr>';
        return;
    }

    productsToShow.forEach((product, index) => {
        const tr = document.createElement('tr');
        
        // Фото
        const photoHtml = product.images && product.images.length > 0
            ? `<img src="${product.images[0]}" class="product-photo" alt="Фото">`
            : '<div class="product-photo bg-light d-flex align-items-center justify-content-center"><i class="bi bi-image text-muted"></i></div>';

        // Маркировка
        const markedBadge = product.marked 
            ? '<span class="marked-badge"><i class="bi bi-qr-code"></i> ЧЗ</span>' 
            : '';

        // Ячейка
        const slot = product.slot || '-';

        tr.innerHTML = `
            <td>${photoHtml}</td>
            <td>
                ${escapeHtml(product.name)}
                ${markedBadge}
            </td>
            <td>${escapeHtml(product.article || '-')}</td>
            <td><code>${escapeHtml(product.code || '-')}</code></td>
            <td>${product.quantity || 0}</td>
            <td><span class="badge bg-secondary slot-badge">${escapeHtml(slot)}</span></td>
            <td>${markedBadge || '<span class="text-muted">-</span>'}</td>
            <td>
                <button class="btn btn-sm btn-outline-primary btn-action" onclick="editProduct('${product.id}')" title="Редактировать">
                    <i class="bi bi-pencil"></i>
                </button>
                <button class="btn btn-sm btn-outline-success btn-action" onclick="openMoveModal('${product.id}', '${escapeHtml(product.name)}', '${escapeHtml(slot)}')" title="Переместить">
                    <i class="bi bi-truck"></i>
                </button>
                <button class="btn btn-sm btn-outline-info btn-action" onclick="viewProduct('${product.id}')" title="Просмотр">
                    <i class="bi bi-eye"></i>
                </button>
            </td>
        `;
        
        tbody.appendChild(tr);
    });
}

// Применение фильтров
function applyFilters() {
    const searchTerm = document.getElementById('product-search').value.toLowerCase();
    const warehouseId = document.getElementById('product-warehouse-filter').value;

    let filtered = products;

    // Фильтр по поиску
    if (searchTerm) {
        filtered = filtered.filter(p => 
            p.name.toLowerCase().includes(searchTerm) ||
            (p.article && p.article.toLowerCase().includes(searchTerm)) ||
            (p.code && p.code.toLowerCase().includes(searchTerm))
        );
    }

    // Фильтр по складу
    if (warehouseId) {
        filtered = filtered.filter(p => p.warehouseId === warehouseId);
    }

    displayProducts(filtered);
}

// Редактирование товара
window.editProduct = function(productId) {
    const product = products.find(p => p.id === productId);
    if (!product) return;

    document.getElementById('edit-product-id').value = product.id;
    document.getElementById('edit-product-name').value = product.name || '';
    document.getElementById('edit-product-article').value = product.article || '';
    document.getElementById('edit-product-slot').value = product.slot || '';
    document.getElementById('edit-product-marked').checked = product.marked || false;

    // Очистка превью фото
    document.getElementById('product-photos-preview').innerHTML = '';

    // Показ модального окна
    const modal = new bootstrap.Modal(document.getElementById('editProductModal'));
    modal.show();
};

// Сохранение товара
async function saveProduct() {
    const productId = document.getElementById('edit-product-id').value;
    const name = document.getElementById('edit-product-name').value;
    const article = document.getElementById('edit-product-article').value;
    const slot = document.getElementById('edit-product-slot').value;
    const marked = document.getElementById('edit-product-marked').checked;

    if (!name) {
        showToast('Название обязательно', 'warning');
        return;
    }

    const updateData = {
        name,
        article,
        marked
        // TODO: Добавление ячейки и фото через API МойСклад
    };

    try {
        const response = await fetch(`/api/products/${productId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(updateData)
        });

        if (response.ok) {
            showToast('Товар обновлен', 'success');
            
            // Закрытие модального окна
            const modal = bootstrap.Modal.getInstance(document.getElementById('editProductModal'));
            modal.hide();
            
            // Обновление списка
            loadProducts();
        } else {
            const result = await response.json();
            showToast('Ошибка: ' + (result.error || 'Неизвестная ошибка'), 'danger');
        }
    } catch (error) {
        showToast('Ошибка: ' + error.message, 'danger');
    }
}

// Открытие модального окна перемещения
window.openMoveModal = function(productId, productName, currentSlot) {
    document.getElementById('move-product-id').value = productId;
    document.getElementById('move-product-name').value = productName;
    document.getElementById('move-product-display').textContent = productName;
    document.getElementById('move-from-slot').value = currentSlot;
    document.getElementById('move-to-slot').value = '';
    document.getElementById('move-comment').value = '';

    const modal = new bootstrap.Modal(document.getElementById('moveProductModal'));
    modal.show();
};

// Перемещение товара
async function moveProduct() {
    const productId = document.getElementById('move-product-id').value;
    const newSlot = document.getElementById('move-to-slot').value;
    const comment = document.getElementById('move-comment').value;

    if (!newSlot) {
        showToast('Укажите новую ячейку', 'warning');
        return;
    }

    // TODO: Реализовать перемещение через API МойСклад
    // Для этого нужно создать перемещение с указанием товара и новой ячейки

    showToast('Перемещение: ' + productId + ' -> ' + newSlot, 'info');
    
    // Закрытие модального окна
    const modal = bootstrap.Modal.getInstance(document.getElementById('moveProductModal'));
    modal.hide();
}

// Просмотр товара
window.viewProduct = function(productId) {
    const product = products.find(p => p.id === productId);
    if (!product) return;

    let message = `Название: ${product.name}\n`;
    message += `Артикул: ${product.article || '-'}\n`;
    message += `Код: ${product.code || '-'}\n`;
    message += `Остаток: ${product.quantity || 0}`;

    alert(message);
};

// Загрузка фото
function handlePhotoUpload(e) {
    const files = e.target.files;
    const preview = document.getElementById('product-photos-preview');
    preview.innerHTML = '';

    Array.from(files).forEach(file => {
        if (!file.type.startsWith('image/')) return;

        const reader = new FileReader();
        reader.onload = function(e) {
            const img = document.createElement('img');
            img.src = e.target.result;
            img.className = 'photo-preview';
            preview.appendChild(img);
        };
        reader.readAsDataURL(file);
    });

    // TODO: Загрузка фото на сервер и привязка к товару
}

// Вспомогательные функции
function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `alert alert-${type} position-fixed bottom-0 end-0 m-3`;
    toast.style.zIndex = '9999';
    toast.style.minWidth = '300px';
    toast.textContent = message;
    document.body.appendChild(toast);

    setTimeout(() => {
        toast.remove();
    }, 3000);
}
