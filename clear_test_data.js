// очистка тестовых данных из базы данных

import 'dotenv/config';
import pg from 'pg';

const { Pool } = pg;

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

async function clearData() {
    console.log('очистка тестовых данных...');
    
    try {
        // удаляем в правильном порядке (сначала дочерние таблицы)
        await pool.query("DELETE FROM group_members WHERE user_id IN (SELECT id FROM users WHERE email LIKE 'test_%@test.com')");
        console.log('очистка group_members...');
        
        await pool.query("DELETE FROM forms WHERE user_id IN (SELECT id FROM users WHERE email LIKE 'test_%@test.com')");
        console.log('очистка forms...');
        
        await pool.query("DELETE FROM groups WHERE name IN ('ИСП31', 'ИСП32', 'ИСП33', 'ИСП34', 'ИСП35', 'ИСП36')");
        console.log('очистка groups...');
        
        await pool.query("DELETE FROM users WHERE email LIKE 'test_%@test.com'");
        console.log('очистка users...');
        
        console.log('\nбаза данных полностью очищена!');
    } catch (err) {
        console.error('ошибка:', err.message);
    } finally {
        pool.end();
    }
}

clearData();