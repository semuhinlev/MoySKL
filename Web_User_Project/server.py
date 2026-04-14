"""
Интеграция МойСклад + Честный ЗНАК
Веб-приложение для управления складом с поддержкой маркировки
"""

import os
import json
import logging
import base64
from datetime import datetime, timedelta
from functools import wraps
from flask import Flask, request, jsonify, render_template, session, redirect, url_for, send_from_directory
from flask_cors import CORS
import requests as http_requests

# ============================================================
# Настройка
# ============================================================

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
QR_DIR = os.path.join(BASE_DIR, 'qr_scans')
PHOTOS_DIR = os.path.join(BASE_DIR, 'static', 'photos')
OFFLINE_DIR = os.path.join(BASE_DIR, 'offline_cache')

os.makedirs(QR_DIR, exist_ok=True)
os.makedirs(PHOTOS_DIR, exist_ok=True)
os.makedirs(OFFLINE_DIR, exist_ok=True)

# ============================================================
# Приложение
# ============================================================

app = Flask(__name__, static_folder='static', template_folder='templates')
CORS(app)
app.secret_key = os.urandom(32)
app.config['SESSION_COOKIE_SECURE'] = False
app.config['SESSION_COOKIE_HTTPONLY'] = True
app.config['PERMANENT_SESSION_LIFETIME'] = timedelta(hours=24)

MOYSKLAD_API = 'https://api.moysklad.ru/api/remap/1.2'


# ============================================================
# Утилиты
# ============================================================

def get_auth():
    """Получить авторизационные данные из сессии"""
    auth = session.get('ms_auth')
    if auth:
        return auth.get('login'), auth.get('password')
    return None, None


def set_auth(login, password):
    """Сохранить авторизацию в сессии"""
    session['ms_auth'] = {'login': login, 'password': password}
    session.permanent = True


def clear_auth():
    """Очистить авторизацию"""
    session.pop('ms_auth', None)


def ms_request(method, endpoint, data=None, params=None):
    """Выполнить запрос к API МойСклад"""
    login, password = get_auth()
    if not login or not password:
        return None, {'error': 'Не авторизован'}

    url = f"{MOYSKLAD_API}{endpoint}"
    try:
        response = http_requests.request(
            method=method,
            url=url,
            auth=(login, password),
            headers={'Content-Type': 'application/json', 'Accept-Encoding': 'gzip'},
            json=data,
            params=params,
            timeout=30
        )
        response.raise_for_status()
        return response.json() if response.content else {}, None
    except http_requests.exceptions.HTTPError as e:
        logger.error(f"MS API Error: {e.response.text if e.response else str(e)}")
        return None, {'error': str(e)}
    except Exception as e:
        logger.error(f"MS Request Error: {str(e)}")
        return None, {'error': str(e)}


def login_required(f):
    """Декоратор проверки авторизации"""
    @wraps(f)
    def decorated(*args, **kwargs):
        login, password = get_auth()
        if not login or not password:
            if request.is_json or request.path.startswith('/api/'):
                return jsonify({'error': 'Требуется авторизация', 'unauthorized': True}), 401
            return redirect(url_for('login_page'))
        return f(*args, **kwargs)
    return decorated


# ============================================================
# Страницы - Авторизация
# ============================================================

@app.route('/')
def index():
    login, password = get_auth()
    if not login or not password:
        return redirect(url_for('login_page'))
    return redirect(url_for('dashboard'))


@app.route('/login')
def login_page():
    return render_template('login.html')


@app.route('/api/auth/login', methods=['POST'])
def api_login():
    data = request.json
    login = data.get('login', '').strip()
    password = data.get('password', '')

    if not login or not password:
        return jsonify({'error': 'Заполните все поля'}), 400

    # Проверяем авторизацию напрямую, до сохранения в сессию
    url = f"{MOYSKLAD_API}/entity/organization"
    try:
        response = http_requests.request(
            method='GET',
            url=url,
            auth=(login, password),
            headers={'Content-Type': 'application/json', 'Accept-Encoding': 'gzip'},
            params={'limit': 1},
            timeout=30
        )
        response.raise_for_status()
        result = response.json() if response.content else {}
    except http_requests.exceptions.HTTPError as e:
        if response.status_code == 401:
            return jsonify({'error': 'Неверный логин или пароль'}), 401
        return jsonify({'error': f'Ошибка API: {response.status_code}'}), 401
    except Exception as e:
        return jsonify({'error': f'Ошибка подключения: {str(e)}'}), 401

    # Сохраняем в сессию
    set_auth(login, password)
    
    org_name = 'МойСклад'
    if result and result.get('rows'):
        org_name = result['rows'][0].get('name', 'МойСклад')

    return jsonify({
        'success': True,
        'org_name': org_name,
        'login': login
    })


@app.route('/api/auth/logout', methods=['POST'])
def api_logout():
    clear_auth()
    return jsonify({'success': True})


@app.route('/api/auth/check', methods=['GET'])
def api_auth_check():
    login, password = get_auth()
    if login and password:
        return jsonify({'authorized': True, 'login': login})
    return jsonify({'authorized': False})


# ============================================================
# Страницы - Основное приложение
# ============================================================

@app.route('/dashboard')
@login_required
def dashboard():
    return render_template('dashboard.html')


@app.route('/products')
@login_required
def products():
    return render_template('products.html')


@app.route('/counterparties')
@login_required
def counterparties():
    return render_template('counterparties.html')


@app.route('/warehouses')
@login_required
def warehouses():
    return render_template('warehouses.html')


@app.route('/stock')
@login_required
def stock():
    return render_template('stock.html')


@app.route('/orders')
@login_required
def orders():
    return render_template('orders.html')


@app.route('/demand')
@login_required
def demand():
    return render_template('demand.html')


@app.route('/supply')
@login_required
def supply():
    return render_template('supply.html')


@app.route('/move')
@login_required
def move():
    return render_template('move.html')


@app.route('/inventory')
@login_required
def inventory():
    return render_template('inventory.html')


@app.route('/entering')
@login_required
def entering():
    return render_template('entering.html')


@app.route('/processing')
@login_required
def processing():
    """Списания - перенаправление на перемещения"""
    return redirect(url_for('move'))


@app.route('/retail')
@login_required
def retail():
    """Розница - перенаправление на реализации"""
    return redirect(url_for('demand'))


@app.route('/serial')
@login_required
def serial():
    """Серийные номера - перенаправление на товары"""
    return redirect(url_for('products'))


@app.route('/scanner')
@login_required
def scanner():
    return render_template('scanner.html')


@app.route('/qr-history')
@login_required
def qr_history():
    return render_template('qr_history.html')


@app.route('/reports')
@login_required
def reports():
    return render_template('reports.html')


@app.route('/labels')
@login_required
def labels():
    """Этикетки - перенаправление на товары"""
    return redirect(url_for('products'))


@app.route('/offline')
@login_required
def offline():
    """Оффлайн режим - перенаправление на сканер"""
    return redirect(url_for('scanner'))


@app.route('/settings')
@login_required
def settings():
    return render_template('settings.html')


@app.route('/logout')
def logout():
    clear_auth()
    return redirect(url_for('login_page'))


# ============================================================
# API Прокси - МойСклад
# ============================================================

@app.route('/api/ms/<path:endpoint>', methods=['GET', 'POST', 'PUT', 'DELETE'])
@login_required
def ms_proxy(endpoint):
    """Прокси к API МойСклад"""
    method = request.method
    
    if method == 'GET':
        result, error = ms_request('GET', f'/{endpoint}', params=request.args.to_dict())
    elif method == 'POST':
        result, error = ms_request('POST', f'/{endpoint}', data=request.json)
    elif method == 'PUT':
        result, error = ms_request('PUT', f'/{endpoint}', data=request.json)
    elif method == 'DELETE':
        result, error = ms_request('DELETE', f'/{endpoint}')
    else:
        return jsonify({'error': 'Метод не поддерживается'}), 405

    if error:
        return jsonify(error), 500
    return jsonify(result)


# ============================================================
# API - QR коды
# ============================================================

@app.route('/api/qr/save', methods=['POST'])
@login_required
def api_qr_save():
    """Сохранение отсканированных QR кодов"""
    data = request.json
    qr_codes = data.get('codes', [])
    filename = data.get('filename')
    source = data.get('source', 'scanner')

    if not qr_codes:
        return jsonify({'error': 'Нет кодов для сохранения'}), 400

    if not filename:
        filename = f"qr_{datetime.now().strftime('%Y%m%d_%H%M%S')}.txt"

    filepath = os.path.join(QR_DIR, filename)
    
    with open(filepath, 'a', encoding='utf-8') as f:
        f.write(f"\n{'='*60}\n")
        f.write(f"Дата: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}\n")
        f.write(f"Источник: {source}\n")
        f.write(f"Количество: {len(qr_codes)}\n")
        f.write(f"{'='*60}\n\n")
        for i, code in enumerate(qr_codes, 1):
            f.write(f"{i}. {code}\n")
        f.write(f"\n")

    return jsonify({
        'success': True,
        'filename': filename,
        'count': len(qr_codes)
    })


@app.route('/api/qr/list', methods=['GET'])
@login_required
def api_qr_list():
    """Список файлов QR"""
    files = []
    for name in os.listdir(QR_DIR):
        if name.endswith('.txt'):
            path = os.path.join(QR_DIR, name)
            stat = os.stat(path)
            files.append({
                'name': name,
                'size': stat.st_size,
                'date': datetime.fromtimestamp(stat.st_mtime).strftime('%d.%m.%Y %H:%M'),
                'lines': sum(1 for line in open(path, 'r', encoding='utf-8') if line.strip() and not line.startswith('=') and not line.startswith('#'))
            })
    files.sort(key=lambda x: x['date'], reverse=True)
    return jsonify(files)


@app.route('/api/qr/file/<filename>', methods=['GET'])
@login_required
def api_qr_file(filename):
    """Получение содержимого файла QR"""
    filepath = os.path.join(QR_DIR, filename)
    if not os.path.exists(filepath):
        return jsonify({'error': 'Файл не найден'}), 404
    
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()
    
    return jsonify({'content': content})


@app.route('/api/qr/delete/<filename>', methods=['DELETE'])
@login_required
def api_qr_delete(filename):
    """Удаление файла QR"""
    filepath = os.path.join(QR_DIR, filename)
    if os.path.exists(filepath):
        os.remove(filepath)
        return jsonify({'success': True})
    return jsonify({'error': 'Файл не найден'}), 404


@app.route('/api/qr/download/<filename>')
@login_required
def api_qr_download(filename):
    """Скачивание файла QR"""
    return send_from_directory(QR_DIR, filename, as_attachment=True)


# ============================================================
# API - Оффлайн режим
# ============================================================

@app.route('/api/offline/save', methods=['POST'])
@login_required
def api_offline_save():
    """Сохранение данных для оффлайн работы"""
    data = request.json
    filename = f"offline_{datetime.now().strftime('%Y%m%d_%H%M%S')}.json"
    filepath = os.path.join(OFFLINE_DIR, filename)
    
    data['_saved_at'] = datetime.now().isoformat()
    
    with open(filepath, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False)
    
    return jsonify({'success': True, 'filename': filename})


@app.route('/api/offline/list', methods=['GET'])
@login_required
def api_offline_list():
    """Список оффлайн данных"""
    files = []
    for name in os.listdir(OFFLINE_DIR):
        if name.endswith('.json'):
            path = os.path.join(OFFLINE_DIR, name)
            stat = os.stat(path)
            files.append({
                'name': name,
                'size': stat.st_size,
                'date': datetime.fromtimestamp(stat.st_mtime).strftime('%d.%m.%Y %H:%M')
            })
    return jsonify(files)


# ============================================================
# API - Отчёты
# ============================================================

@app.route('/api/report/stock/byproduct', methods=['GET'])
@login_required
def api_report_stock_byproduct():
    """Отчёт по остаткам (полный)"""
    result, error = ms_request('GET', '/report/stock/byproduct', params=request.args.to_dict())
    if error:
        return jsonify(error), 500
    return jsonify(result)


@app.route('/api/report/stock/all', methods=['GET'])
@login_required
def api_report_stock_all():
    """Отчёт по остаткам (детальный по складам)"""
    result, error = ms_request('GET', '/report/stock/all', params=request.args.to_dict())
    if error:
        return jsonify(error), 500
    return jsonify(result)


@app.route('/api/report/sales', methods=['GET'])
@login_required
def api_report_sales():
    """Отчёт по продажам"""
    result, error = ms_request('GET', '/report/sales/byproduct', params=request.args.to_dict())
    if error:
        return jsonify(error), 500
    return jsonify(result)


# ============================================================
# Запуск
# ============================================================

if __name__ == '__main__':
    print("\n" + "="*60)
    print("  Интеграция МойСклад + Честный ЗНАК")
    print("  Откройте: http://localhost:5000")
    print("="*60 + "\n")
    app.run(host='0.0.0.0', port=5000, debug=False)
