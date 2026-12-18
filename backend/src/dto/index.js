// One DTO per entity. Request keys are camelCase, database columns are snake_case.

const GENDERS = ['Male', 'Female', 'Other'];
const STATUSES = ['Present', 'Absent', 'Late', 'Excused'];

const teacherDto = {
  entity: 'teacher',
  table: 'teachers',
  select: 'SELECT t.* FROM teachers t',
  order: 't.id DESC',
  fields: [
    { key: 'fullName', column: 'full_name', type: 'string', required: true, max: 100, label: 'Full name' },
    { key: 'email', column: 'email', type: 'email', label: 'Email' },
    { key: 'phone', column: 'phone', type: 'string', max: 30, label: 'Phone' },
  ],
};

const classDto = {
  entity: 'class',
  table: 'classes',
  select: `SELECT t.*, te.full_name AS teacher_name
           FROM classes t LEFT JOIN teachers te ON te.id = t.teacher_id`,
  order: 't.id DESC',
  fields: [
    { key: 'name', column: 'name', type: 'string', required: true, max: 100, label: 'Class name' },
    { key: 'room', column: 'room', type: 'string', max: 30, label: 'Room' },
    { key: 'teacherId', column: 'teacher_id', type: 'int', label: 'Teacher' },
  ],
  extra: [{ key: 'teacherName', column: 'teacher_name' }],
};

const studentDto = {
  entity: 'student',
  table: 'students',
  select: `SELECT t.*, c.name AS class_name
           FROM students t LEFT JOIN classes c ON c.id = t.class_id`,
  order: 't.id DESC',
  fields: [
    { key: 'fullName', column: 'full_name', type: 'string', required: true, max: 100, label: 'Full name' },
    { key: 'gender', column: 'gender', type: 'enum', values: GENDERS, required: true, label: 'Gender' },
    { key: 'email', column: 'email', type: 'email', label: 'Email' },
    { key: 'dob', column: 'dob', type: 'date', label: 'Date of birth' },
    { key: 'classId', column: 'class_id', type: 'int', label: 'Class' },
  ],
  extra: [{ key: 'className', column: 'class_name' }],
};

const attendanceDto = {
  entity: 'attendance',
  table: 'attendance',
  select: `SELECT t.*, s.full_name AS student_name, c.name AS class_name
           FROM attendance t
           JOIN students s ON s.id = t.student_id
           JOIN classes  c ON c.id = t.class_id`,
  order: 't.date DESC, t.id DESC',
  fields: [
    { key: 'studentId', column: 'student_id', type: 'int', required: true, label: 'Student' },
    { key: 'classId', column: 'class_id', type: 'int', required: true, label: 'Class' },
    { key: 'date', column: 'date', type: 'date', required: true, label: 'Date' },
    { key: 'status', column: 'status', type: 'enum', values: STATUSES, required: true, label: 'Status' },
  ],
  extra: [
    { key: 'studentName', column: 'student_name' },
    { key: 'className', column: 'class_name' },
  ],
};

module.exports = { teacherDto, classDto, studentDto, attendanceDto, GENDERS, STATUSES };
