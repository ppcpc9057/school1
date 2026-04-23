async function runTests() {
  const BASE_URL = 'http://localhost:5000';

  const fetchJson = async (url, options = {}) => {
    const res = await fetch(url, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...options.headers }
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error || res.statusText);
    return data;
  };

  try {
    console.log('1. Testing /api/auth/setup...');
    const setupRes = await fetchJson(`${BASE_URL}/api/auth/setup`, { method: 'POST' });
    console.log('Setup Response:', setupRes);
    const schoolId = setupRes.schoolId;

    console.log('\n2. Testing /api/auth/login (Admin)...');
    const loginRes = await fetchJson(`${BASE_URL}/api/auth/login`, {
      method: 'POST', body: JSON.stringify({ email: 'admin@demo.com', password: 'admin123' })
    });
    const adminToken = loginRes.token;
    console.log('Login successful, got token');

    console.log('\n3. Testing /api/classes (Admin)...');
    const classRes = await fetchJson(`${BASE_URL}/api/classes`, {
      method: 'POST', body: JSON.stringify({ name: 'Math 101' }),
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    console.log('Class created:', classRes);
    const classId = classRes.id;

    console.log('\n4. Registering a Teacher...');
    const teacherReg = await fetchJson(`${BASE_URL}/api/auth/register`, {
      method: 'POST', body: JSON.stringify({
        email: 'teacher@demo.com', password: 'password', name: 'John Doe', role: 'TEACHER', schoolId
      })
    });
    const teacherId = teacherReg.userId;
    console.log('Teacher registered:', teacherId);

    console.log('\n5. Creating a Subject...');
    const subjectRes = await fetchJson(`${BASE_URL}/api/subjects`, {
      method: 'POST', body: JSON.stringify({ name: 'Algebra', classId, teacherId }),
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    console.log('Subject created:', subjectRes);
    const subjectId = subjectRes.id;

    console.log('\n6. Teacher Login...');
    const teacherLogin = await fetchJson(`${BASE_URL}/api/auth/login`, {
      method: 'POST', body: JSON.stringify({ email: 'teacher@demo.com', password: 'password' })
    });
    const teacherToken = teacherLogin.token;

    console.log('\n7. Creating a Lesson (Teacher)...');
    const lessonRes = await fetchJson(`${BASE_URL}/api/lessons`, {
      method: 'POST', body: JSON.stringify({ subjectId, topic: 'Linear Equations', content: 'y = mx + b' }),
      headers: { Authorization: `Bearer ${teacherToken}` }
    });
    console.log('Lesson created:', lessonRes);

    console.log('\n8. Creating a Task (Teacher)...');
    const taskRes = await fetchJson(`${BASE_URL}/api/tasks`, {
      method: 'POST', body: JSON.stringify({
        subjectId, title: 'Homework 1', description: 'Solve equations', type: 'HOMEWORK',
        startDate: new Date().toISOString(), dueDate: new Date(Date.now() + 86400000).toISOString()
      }),
      headers: { Authorization: `Bearer ${teacherToken}` }
    });
    console.log('Task created:', taskRes);

    console.log('\nAll tests passed successfully!');
  } catch (error) {
    console.error('Test failed:', error.message);
  }
}

runTests();
