// создание нового пользователя через командную строку

import 'dotenv/config';
import bcrypt from 'bcryptjs';
import pg from 'pg';

const { Pool } = pg;

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

const [,, email, password, firstName, lastName, role] = process.argv;

if (!email || !password || !firstName || !lastName || !role) {
    console.log('использование: node create_user.js <email> <пароль> <имя> <фамилия> <роль>');
    console.log('пример: node create_user.js admin2@univ.edu mypass123 Петр Петров admin');
    console.log('доступные роли: student, professor, admin');
    process.exit(1);
}

async function createUser() {
    const hash = bcrypt.hashSync(password, 10);
    
    try {
        await pool.query(
            "INSERT INTO users (email, password, first_name, last_name, group_name, role) VALUES ($1, $2, $3, $4, $5, $6)",
            [email, hash, firstName, lastName, '', role]
        );
        console.log(`пользователь ${email} с ролью '${role}' успешно создан`);
    } catch (err) {
        if (err.code === '23505') {
            console.error('ошибка: пользователь с таким email уже существует');
        } else {
            console.error('ошибка базы данных:', err.message);
        }
    } finally {
        pool.end();
    }
}

createUser();
