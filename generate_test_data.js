// генерация тестовых данных — создание преподавателей, студентов, групп и анкет

import 'dotenv/config';
import bcrypt from 'bcryptjs';
import pg from 'pg';

const { Pool } = pg;

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

const directions = ['Java', 'Backend', 'Frontend', 'Data Scientists'];
const groupDirections = ['Java', 'Backend', 'Frontend', 'Data Scientists', 'Практика', 'Английский'];

const maleFirstNames = ['Александр', 'Дмитрий', 'Максим', 'Иван', 'Артем', 'Михаил', 'Даниил', 'Егор', 'Илья', 'Владислав'];
const femaleFirstNames = ['Анна', 'Мария', 'Елена', 'Дарья', 'Ольга', 'Екатерина', 'Алиса', 'София', 'Виктория', 'Полина'];
const maleLastNames = ['Смирнов', 'Иванов', 'Кузнецов', 'Соколов', 'Попов', 'Лебедев', 'Козлов', 'Новиков', 'Морозов', 'Петров', 'Волков', 'Соловьев', 'Васильев', 'Зайцев', 'Павлов'];
const femaleLastNames = ['Смирнова', 'Иванова', 'Кузнецова', 'Соколова', 'Попова', 'Лебедева', 'Козлова', 'Новикова', 'Морозова', 'Петрова', 'Волкова', 'Соловьева', 'Васильева', 'Зайцева', 'Павлова'];

// группы студентов (только эти три)
const studentGroups = ['ИСП21', 'ИСП22', 'ИСП23'];

// проектные группы для распределения (только эти шесть)
const projectGroups = ['ИСП31', 'ИСП32', 'ИСП33', 'ИСП34', 'ИСП35', 'ИСП36'];

// выбор случайного элемента из массива
function getRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
}

// генерация случайного имени и фамилии
function getRandomPerson() {
    const isMale = Math.random() > 0.5;
    return {
        firstName: getRandom(isMale ? maleFirstNames : femaleFirstNames),
        lastName: getRandom(isMale ? maleLastNames : femaleLastNames)
    };
}

// перемешивание массива
function shuffle(array) {
    return array.sort(() => 0.5 - Math.random());
}

// основная функция генерации данных
async function generateData() {
    console.log('очистка старых тестовых данных...');
    
    try {
        // полное удаление старых тестовых данных в правильном порядке
        await pool.query("DELETE FROM group_members WHERE user_id IN (SELECT id FROM users WHERE email LIKE 'test_%@test.com')");
        await pool.query("DELETE FROM forms WHERE user_id IN (SELECT id FROM users WHERE email LIKE 'test_%@test.com')");
        await pool.query("DELETE FROM groups WHERE name IN ('ИСП31', 'ИСП32', 'ИСП33', 'ИСП34', 'ИСП35', 'ИСП36')");
        await pool.query("DELETE FROM users WHERE email LIKE 'test_%@test.com'");
        
        console.log('начинаем генерацию новых тестовых данных...');
        
        const hash = bcrypt.hashSync('password123', 10);

        // создание преподавателей
        const profIds = [];
        for (let i = 1; i <= 5; i++) {
            const person = getRandomPerson();
            const res = await pool.query(
                "INSERT INTO users (email, password, first_name, last_name, group_name, role) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id",
                [`test_prof${i}@test.com`, hash, person.firstName, person.lastName, '', 'professor']
            );
            profIds.push(res.rows[0].id);
        }
        console.log('создано 5 преподавателей.');

        // создание 6 проектных групп с конкретными названиями
        const groupIds = [];
        
        for (let i = 0; i < projectGroups.length; i++) {
            const randomProfId = profIds[Math.floor(Math.random() * profIds.length)];
            
            const res = await pool.query(
                "INSERT INTO groups (name, direction, professor_id) VALUES ($1, $2, $3) RETURNING id",
                [projectGroups[i], getRandom(groupDirections), randomProfId]
            );
            groupIds.push(res.rows[0].id);
        }
        console.log('создано 6 проектных групп: ИСП31, ИСП32, ИСП33, ИСП34, ИСП35, ИСП36');

        // создание 30 студентов с анкетами
        for (let i = 1; i <= 30; i++) {
            const person = getRandomPerson();
            const randomStudentGroup = getRandom(studentGroups);
            
            const res = await pool.query(
                "INSERT INTO users (email, password, first_name, last_name, group_name, role) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id",
                [`test_student${i}@test.com`, hash, person.firstName, person.lastName, randomStudentGroup, 'student']
            );
            const studentId = res.rows[0].id;

            const shuffledDirs = shuffle([...directions]);
            const hasDebt = Math.random() > 0.7;
            await pool.query(
                "INSERT INTO forms (user_id, p1, p2, p3, p4, has_debt) VALUES ($1, $2, $3, $4, $5, $6)",
                [studentId, shuffledDirs[0], shuffledDirs[1], shuffledDirs[2], shuffledDirs[3], hasDebt]
            );

            if (Math.random() > 0.2) {
                const randomGroupId = getRandom(groupIds);
                await pool.query(
                    "INSERT INTO group_members (group_id, user_id) VALUES ($1, $2)",
                    [randomGroupId, studentId]
                );
            }
        }
        console.log('создано 30 студентов с заполненными анкетами.');

        console.log('\nгенерация успешно завершена!');
        console.log('данные для входа:');
        console.log('преподаватели: от test_prof1@test.com до test_prof5@test.com');
        console.log('студенты: от test_student1@test.com до test_student30@test.com');
        console.log('пароль для всех: password123');
        console.log('группы студентов: ИСП21, ИСП22, ИСП23');
        console.log('проектные группы: ИСП31, ИСП32, ИСП33, ИСП34, ИСП35, ИСП36');
    } catch (err) {
        console.error('ошибка при генерации данных:', err);
    } finally {
        pool.end();
    }
}

generateData();
