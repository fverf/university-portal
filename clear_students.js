// очистка всех студентов из базы данных

import 'dotenv/config';
import pg from 'pg';

const { Pool } = pg;

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

async function clearStudents() {
    console.log('удаление студентов из базы данных...');
    
    try {
        // 1. сначала удаляем связи из group_members
        await pool.query(`
            DELETE FROM group_members 
            WHERE user_id IN (SELECT id FROM users WHERE role = 'student')
        `);
        console.log('связи в group_members удалены');
        
        // 2. удаляем анкеты студентов из forms
        await pool.query(`
            DELETE FROM forms 
            WHERE user_id IN (SELECT id FROM users WHERE role = 'student')
        `);
        console.log('анкеты студентов удалены');
        
        // 3. удаляем самих студентов из users
        const result = await pool.query(`
            DELETE FROM users 
            WHERE role = 'student'
            RETURNING email
        `);
        
        console.log(`студенты удалены: ${result.rowCount} чел.`);
        console.log('\nготово! студенты удалены, преподаватели и админы сохранены');
        
    } catch (err) {
        console.error('ошибка:', err.message);
    } finally {
        pool.end();
    }
}

clearStudents();
