import os
from flask import Flask, request, jsonify, Response
from flask_cors import CORS
import psycopg2
import psycopg2.extras
import jwt
from werkzeug.security import generate_password_hash, check_password_hash
import functools
import csv
import io

app = Flask(__name__)
CORS(app)
SECRET_KEY = os.environ.get('JWT_SECRET', 'super-secret-key-change-in-production')
DATABASE_URL = os.environ.get('DATABASE_URL', 'postgresql://neondb_owner:npg_2eiDKZXg1bOr@ep-morning-pine-amlun1sv-pooler.c-5.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require')

def get_db():
    conn = psycopg2.connect(DATABASE_URL, cursor_factory=psycopg2.extras.RealDictCursor)
    return conn

def init_db():
    try:
        conn = get_db()
        c = conn.cursor()
        c.execute('''CREATE TABLE IF NOT EXISTS users (
            id SERIAL PRIMARY KEY,
            email VARCHAR(255) UNIQUE NOT NULL,
            password VARCHAR(255) NOT NULL,
            first_name VARCHAR(255) NOT NULL,
            last_name VARCHAR(255) NOT NULL,
            group_name VARCHAR(255),
            role VARCHAR(50) DEFAULT 'student'
        )''')
        c.execute('''CREATE TABLE IF NOT EXISTS groups (
            id SERIAL PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            direction VARCHAR(255) NOT NULL,
            professor_id INTEGER REFERENCES users(id) ON DELETE CASCADE
        )''')
        c.execute('''CREATE TABLE IF NOT EXISTS group_members (
            group_id INTEGER REFERENCES groups(id) ON DELETE CASCADE,
            user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
            PRIMARY KEY (group_id, user_id)
        )''')
        c.execute('''CREATE TABLE IF NOT EXISTS forms (
            user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
            p1 VARCHAR(255),
            p2 VARCHAR(255),
            p3 VARCHAR(255),
            p4 VARCHAR(255),
            has_debt BOOLEAN DEFAULT false
        )''')

        c.execute("SELECT COUNT(*) as count FROM users WHERE email = 'admin@admin.admin'")
        if c.fetchone()['count'] == 0:
            c.execute("INSERT INTO users (email, password, first_name, last_name, group_name, role) VALUES (%s, %s, %s, %s, %s, %s)",
                      ('admin@admin.admin', generate_password_hash('admin123'), 'Главный', 'Админ', '', 'admin'))
            
        c.execute("SELECT COUNT(*) as count FROM users WHERE email = 'prof@prof.prof'")
        if c.fetchone()['count'] == 0:
            c.execute("INSERT INTO users (email, password, first_name, last_name, group_name, role) VALUES (%s, %s, %s, %s, %s, %s)",
                      ('prof@prof.prof', generate_password_hash('prof123'), 'Иван', 'Иванов', '', 'professor'))

        c.execute("SELECT COUNT(*) as count FROM users WHERE email = 'student@student.student'")
        if c.fetchone()['count'] == 0:
            c.execute("INSERT INTO users (email, password, first_name, last_name, group_name, role) VALUES (%s, %s, %s, %s, %s, %s)",
                      ('student@student.student', generate_password_hash('student123'), 'Студент', 'Студентов', 'ИВТ-1', 'student'))
            
        conn.commit()
        conn.close()
        print("PostgreSQL connected and initialized in Python backend.")
    except Exception as e:
        print("PostgreSQL connection failed. Please check DATABASE_URL.", e)

init_db()

def token_required(f):
    @functools.wraps(f)
    def decorated(*args, **kwargs):
        auth_header = request.headers.get('Authorization')
        if not auth_header or not auth_header.startswith('Bearer '):
            return jsonify({'error': 'Не авторизован'}), 401
        token = auth_header.split(' ')[1]
        try:
            data = jwt.decode(token, SECRET_KEY, algorithms=["HS256"])
            request.user = data
        except Exception as e:
            return jsonify({'error': 'Недействительный токен'}), 403
        return f(*args, **kwargs)
    return decorated

@app.route('/api/register', methods=['POST'])
def register():
    data = request.json
    hashed = generate_password_hash(data['password'])
    try:
        conn = get_db()
        c = conn.cursor()
        c.execute("INSERT INTO users (email, password, first_name, last_name, group_name, role) VALUES (%s, %s, %s, %s, %s, 'student') RETURNING id",
                  (data['email'], hashed, data['firstName'], data['lastName'], data.get('groupName', '')))
        conn.commit()
        user_id = c.fetchone()['id']
        conn.close()
        return jsonify({'success': True})
    except psycopg2.IntegrityError:
        return jsonify({'error': 'Пользователь с таким email уже существует'}), 400
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/login', methods=['POST'])
def login():
    data = request.json
    conn = get_db()
    c = conn.cursor()
    c.execute("SELECT * FROM users WHERE email = %s", (data['email'],))
    user = c.fetchone()
    conn.close()
    if not user or not check_password_hash(user['password'], data['password']):
        return jsonify({'error': 'Неверный email или пароль'}), 401
    
    token = jwt.encode({'id': user['id'], 'role': user['role'], 'email': user['email']}, SECRET_KEY, algorithm="HS256")
    return jsonify({
        'token': token,
        'user': {'id': user['id'], 'email': user['email'], 'role': user['role'], 'firstName': user['first_name'], 'lastName': user['last_name']}
    })

@app.route('/api/me', methods=['GET'])
@token_required
def me():
    conn = get_db()
    c = conn.cursor()
    c.execute('SELECT id, email, role, first_name as "firstName", last_name as "lastName", group_name as "groupName" FROM users WHERE id = %s', (request.user['id'],))
    user = c.fetchone()
    conn.close()
    if not user:
        return jsonify({'error': 'Не найдено'}), 404
    return jsonify(dict(user))

@app.route('/api/admin/users', methods=['GET'])
@token_required
def admin_users():
    if request.user['role'] != 'admin':
        return jsonify({'error': 'Доступ запрещен'}), 403
    conn = get_db()
    c = conn.cursor()
    c.execute('SELECT id, email, role, first_name as "firstName", last_name as "lastName", group_name as "groupName" FROM users ORDER BY id DESC')
    users = c.fetchall()
    conn.close()
    return jsonify([dict(u) for u in users])

@app.route('/api/admin/users/<int:id>/role', methods=['PUT'])
@token_required
def admin_update_role(id):
    if request.user['role'] != 'admin':
        return jsonify({'error': 'Доступ запрещен'}), 403
    role = request.json['role']
    conn = get_db()
    c = conn.cursor()
    c.execute("UPDATE users SET role = %s WHERE id = %s", (role, id))
    conn.commit()
    conn.close()
    return jsonify({'success': True})

@app.route('/api/admin/users/<int:id>', methods=['DELETE'])
@token_required
def admin_delete_user(id):
    if request.user['role'] != 'admin':
        return jsonify({'error': 'Доступ запрещен'}), 403
    conn = get_db()
    c = conn.cursor()
    c.execute("DELETE FROM users WHERE id = %s", (id,))
    conn.commit()
    conn.close()
    return jsonify({'success': True})

@app.route('/api/student/form', methods=['POST', 'GET'])
@token_required
def student_form():
    conn = get_db()
    c = conn.cursor()
    if request.method == 'POST':
        data = request.json
        c.execute("""
            INSERT INTO forms (user_id, p1, p2, p3, p4, has_debt) 
            VALUES (%s, %s, %s, %s, %s, %s)
            ON CONFLICT(user_id) DO UPDATE SET 
            p1=EXCLUDED.p1, p2=EXCLUDED.p2, p3=EXCLUDED.p3, p4=EXCLUDED.p4, has_debt=EXCLUDED.has_debt
        """, (request.user['id'], data['p1'], data['p2'], data['p3'], data['p4'], data['hasDebt']))
        conn.commit()
        conn.close()
        return jsonify({'success': True})
    else:
        c.execute('SELECT p1, p2, p3, p4, has_debt as "hasDebt" FROM forms WHERE user_id = %s', (request.user['id'],))
        form = c.fetchone()
        conn.close()
        if form:
            d = dict(form)
            d['hasDebt'] = bool(d['hasDebt'])
            return jsonify(d)
        return jsonify(None)

@app.route('/api/student/status', methods=['GET'])
@token_required
def student_status():
    conn = get_db()
    c = conn.cursor()
    c.execute("""
        SELECT g.name as "groupName", g.direction, p.first_name as "profFirstName", p.last_name as "profLastName" 
        FROM group_members gm 
        JOIN groups g ON gm.group_id = g.id 
        JOIN users p ON g.professor_id = p.id 
        WHERE gm.user_id = %s
    """, (request.user['id'],))
    status = c.fetchall()
    conn.close()
    return jsonify([dict(s) for s in status])

@app.route('/api/professor/students', methods=['GET'])
@token_required
def professor_students():
    if request.user['role'] not in ['professor', 'admin']:
        return jsonify({'error': 'Доступ запрещен'}), 403
    direction = request.args.get('direction', '')
    debt_status = request.args.get('debtStatus', 'all')
    
    query = """
        SELECT u.id, u.first_name as "firstName", u.last_name as "lastName", u.group_name as "groupName", 
               f.p1, f.p2, f.p3, f.p4, f.has_debt as "hasDebt", 
               STRING_AGG(g.name, ', ') as "assignedGroup"
        FROM users u
        JOIN forms f ON u.id = f.user_id
        LEFT JOIN group_members gm ON u.id = gm.user_id
        LEFT JOIN groups g ON gm.group_id = g.id
        WHERE u.role = 'student'
    """
    params = []
    if direction:
        query += " AND (f.p1 = %s OR f.p2 = %s OR f.p3 = %s OR f.p4 = %s)"
        params.extend([direction, direction, direction, direction])
    if debt_status == 'debt':
        query += " AND f.has_debt = true"
    elif debt_status == 'no_debt':
        query += " AND f.has_debt = false"
        
    query += " GROUP BY u.id, f.p1, f.p2, f.p3, f.p4, f.has_debt"
        
    if direction:
        query += """ ORDER BY f.has_debt ASC, 
                     CASE 
                        WHEN f.p1 = %s THEN 1 
                        WHEN f.p2 = %s THEN 2 
                        WHEN f.p3 = %s THEN 3 
                        WHEN f.p4 = %s THEN 4 
                        ELSE 5 
                     END ASC, 
                     u.last_name ASC"""
        params.extend([direction] * 4)
    else:
        query += " ORDER BY f.has_debt ASC, u.last_name ASC"
    
    conn = get_db()
    c = conn.cursor()
    c.execute(query, tuple(params))
    students = c.fetchall()
    
    res = []
    for s in students:
        d = dict(s)
        d['hasDebt'] = bool(d['hasDebt'])
        res.append(d)
        
    conn.close()
    return jsonify(res)

@app.route('/api/professor/groups', methods=['GET', 'POST'])
@token_required
def professor_groups():
    conn = get_db()
    c = conn.cursor()
    if request.method == 'GET':
        c.execute("""
            SELECT g.id, g.name, g.direction, g.professor_id as "professorId", 
                   u.first_name as "profFirstName", u.last_name as "profLastName",
                   (SELECT COUNT(*) FROM group_members WHERE group_id = g.id)::int as "memberCount"
            FROM groups g
            JOIN users u ON g.professor_id = u.id
        """)
        groups = c.fetchall()
        conn.close()
        return jsonify([dict(g) for g in groups])
    else:
        if request.user['role'] != 'professor':
            return jsonify({'error': 'Доступ запрещен'}), 403
        data = request.json
        c.execute("INSERT INTO groups (name, direction, professor_id) VALUES (%s, %s, %s) RETURNING id",
                  (data['name'], data['direction'], request.user['id']))
        group_id = c.fetchone()['id']
        
        student_ids = data.get('studentIds', [])
        for sid in student_ids:
            c.execute("INSERT INTO group_members (group_id, user_id) VALUES (%s, %s) ON CONFLICT DO NOTHING", (group_id, sid))
            
        conn.commit()
        conn.close()
        return jsonify({'id': group_id})

@app.route('/api/professor/groups/<int:id>', methods=['DELETE'])
@token_required
def delete_group(id):
    if request.user['role'] != 'professor':
        return jsonify({'error': 'Доступ запрещен'}), 403
    conn = get_db()
    c = conn.cursor()
    c.execute("DELETE FROM groups WHERE id = %s AND professor_id = %s", (id, request.user['id']))
    conn.commit()
    conn.close()
    return jsonify({'success': True})

@app.route('/api/professor/groups/<int:id>/members', methods=['GET'])
@token_required
def group_members(id):
    conn = get_db()
    c = conn.cursor()
    c.execute("""
        SELECT u.id, u.first_name as "firstName", u.last_name as "lastName", u.group_name as "groupName" 
        FROM group_members gm 
        JOIN users u ON gm.user_id = u.id 
        WHERE gm.group_id = %s
    """, (id,))
    members = c.fetchall()
    conn.close()
    return jsonify([dict(m) for m in members])

@app.route('/api/professor/groups/<int:group_id>/assign', methods=['POST'])
@token_required
def assign_student(group_id):
    if request.user['role'] != 'professor':
        return jsonify({'error': 'Доступ запрещен'}), 403
    user_id = request.json['userId']
    conn = get_db()
    c = conn.cursor()
    c.execute("SELECT id FROM groups WHERE id = %s AND professor_id = %s", (group_id, request.user['id']))
    group = c.fetchone()
    if not group:
        conn.close()
        return jsonify({'error': 'Нет доступа к этой группе'}), 403
    c.execute("INSERT INTO group_members (group_id, user_id) VALUES (%s, %s) ON CONFLICT DO NOTHING", (group_id, user_id))
    conn.commit()
    conn.close()
    return jsonify({'success': True})

@app.route('/api/professor/groups/<int:group_id>/unassign', methods=['POST'])
@token_required
def unassign_student(group_id):
    if request.user['role'] != 'professor':
        return jsonify({'error': 'Доступ запрещен'}), 403
    user_id = request.json['userId']
    conn = get_db()
    c = conn.cursor()
    c.execute("SELECT id FROM groups WHERE id = %s AND professor_id = %s", (group_id, request.user['id']))
    group = c.fetchone()
    if not group:
        conn.close()
        return jsonify({'error': 'Нет доступа к этой группе'}), 403
    c.execute("DELETE FROM group_members WHERE group_id = %s AND user_id = %s", (group_id, user_id))
    conn.commit()
    conn.close()
    return jsonify({'success': True})

@app.route('/api/professor/export', methods=['GET'])
@token_required
def export_csv():
    if request.user['role'] not in ['professor', 'admin']:
        return jsonify({'error': 'Доступ запрещен'}), 403
        
    direction = request.args.get('direction', '')
    debt_status = request.args.get('debtStatus', 'all')
    
    query = """
        SELECT u.first_name, u.last_name, u.group_name as original_group, f.has_debt, 
               f.p1, f.p2, f.p3, f.p4,
               STRING_AGG(g.name, ', ') as assigned_group, STRING_AGG(g.direction, ', ') as direction
        FROM users u
        JOIN forms f ON u.id = f.user_id
        LEFT JOIN group_members gm ON u.id = gm.user_id
        LEFT JOIN groups g ON gm.group_id = g.id
        WHERE u.role = 'student'
    """
    params = []
    if direction:
        query += " AND (f.p1 = %s OR f.p2 = %s OR f.p3 = %s OR f.p4 = %s)"
        params.extend([direction, direction, direction, direction])
    if debt_status == 'debt':
        query += " AND f.has_debt = true"
    elif debt_status == 'no_debt':
        query += " AND f.has_debt = false"
        
    query += " GROUP BY u.id, f.p1, f.p2, f.p3, f.p4, f.has_debt"
        
    if direction:
        query += """ ORDER BY f.has_debt ASC, 
                     CASE 
                        WHEN f.p1 = %s THEN 1 
                        WHEN f.p2 = %s THEN 2 
                        WHEN f.p3 = %s THEN 3 
                        WHEN f.p4 = %s THEN 4 
                        ELSE 5 
                     END ASC, 
                     u.last_name ASC"""
        params.extend([direction] * 4)
    else:
        query += " ORDER BY f.has_debt ASC, u.last_name ASC"
        
    conn = get_db()
    c = conn.cursor()
    c.execute(query, tuple(params))
    rows = c.fetchall()
    conn.close()
    
    si = io.StringIO()
    cw = csv.writer(si, delimiter=';')
    cw.writerow(['Имя', 'Фамилия', 'Учебная группа', 'Долги', 'Приоритет 1', 'Приоритет 2', 'Приоритет 3', 'Приоритет 4', 'Распределен в', 'Направление'])
    for r in rows:
        cw.writerow([
            r['first_name'], r['last_name'], r['original_group'],
            'Да' if r['has_debt'] else 'Нет',
            r['p1'], r['p2'], r['p3'], r['p4'],
            r['assigned_group'] or 'Нет', r['direction'] or 'Нет'
        ])
        
    output = si.getvalue()
    return Response(
        output.encode('utf-8-sig'),
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment;filename=students.csv"}
    )

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000)
