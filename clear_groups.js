// очистка всех проектных групп из базы данных

import 'dotenv/config';
import pg from 'pg';

const { Pool } = pg;

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

async function clearGroups() {
    console.log('удаление всех групп из базы данных...');
    
    try {
        // сначала удаляем связи студентов с группами
        await pool.query('DELETE FROM group_members');
        console.log('связи в group_members удалены');
        
        // затем удаляем сами группы
        const result = await pool.query('DELETE FROM groups RETURNING name');
        
        console.log(`группы удалены: ${result.rowCount} шт.`);
        console.log('преподаватели, студенты и админы сохранены');
        console.log('\nготово! база очищена от групп');
        
    } catch (err) {
        console.error('ошибка:', err.message);
    } finally {
        pool.end();
    }
}

clearGroups();
