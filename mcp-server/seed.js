import { DatabaseSync } from 'node:sqlite';

const db = new DatabaseSync('company.db');

db.exec(`
  CREATE TABLE IF NOT EXISTS employees (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT,
    department TEXT,
    role TEXT,
    salary INTEGER
  );

  CREATE TABLE IF NOT EXISTS sales (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product TEXT,
    revenue INTEGER,
    quarter TEXT
  );
`);

db.exec('DELETE FROM employees; DELETE FROM sales;');

const insertEmp = db.prepare('INSERT INTO employees (name, department, role, salary) VALUES (?, ?, ?, ?)');
insertEmp.run('Aarav Sharma', 'Engineering', 'Lead AI Architect', 145000);
insertEmp.run('Priya Patel', 'Product', 'Senior PM', 125000);
insertEmp.run('Rohan Verma', 'Sales', 'Enterprise Account Exec', 110000);

const insertSales = db.prepare('INSERT INTO sales (product, revenue, quarter) VALUES (?, ?, ?)');
insertSales.run('VoxEnterprise License', 320000, 'Q3');
insertSales.run('CloudSync Add-on', 140000, 'Q3');
insertSales.run('VoxEnterprise License', 410000, 'Q4');

console.log('company.db seeded successfully.');