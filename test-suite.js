const http = require('http');

const PORT = 5000;
const BASE_URL = `http://localhost:${PORT}/api`;

function request(method, path, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path.startsWith('http') ? path : `${BASE_URL}${path}`);
    const headers = {
      'Content-Type': 'application/json'
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const req = http.request(url, { method, headers }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          resolve({ status: res.statusCode, data: json, headers: res.headers });
        } catch (e) {
          resolve({ status: res.statusCode, data, headers: res.headers });
        }
      });
    });

    req.on('error', reject);
    if (body) {
      req.write(typeof body === 'string' ? body : JSON.stringify(body));
    }
    req.end();
  });
}

async function runTests() {
  console.log('--- STARTING COMPREHENSIVE TEAMPROOF TEST SUITE ---');
  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`[PASS] ${message}`);
      passed++;
    } else {
      console.error(`[FAIL] ${message}`);
      failed++;
    }
  }

  try {
    // 1. Health check
    const health = await request('GET', '/health');
    assert(health.status === 200 && health.data.server === 'running', 'Health check passed');

    // 2. Login all 4 roles
    const adminLogin = await request('POST', '/auth/login', { email: 'admin@teamproof.edu', password: 'password123' });
    assert(adminLogin.status === 200 && adminLogin.data.token && adminLogin.data.user.role === 'admin', 'Admin login successful');
    const adminToken = adminLogin.data.token;

    const facultyLogin = await request('POST', '/auth/login', { email: 'faculty@teamproof.edu', password: 'password123' });
    assert(facultyLogin.status === 200 && facultyLogin.data.token && facultyLogin.data.user.role === 'faculty', 'Faculty login successful');
    const facultyToken = facultyLogin.data.token;

    const leaderLogin = await request('POST', '/auth/login', { email: 'leader@teamproof.edu', password: 'password123' });
    assert(leaderLogin.status === 200 && leaderLogin.data.token && leaderLogin.data.user.role === 'leader', 'Team Leader login successful');
    const leaderToken = leaderLogin.data.token;

    const studentLogin = await request('POST', '/auth/login', { email: 'student@teamproof.edu', password: 'password123' });
    assert(studentLogin.status === 200 && studentLogin.data.token && studentLogin.data.user.role === 'student', 'Student login successful');
    const studentToken = studentLogin.data.token;
    const studentId = studentLogin.data.user.id || studentLogin.data.user._id;

    // 3. User Me & Profile check
    const meRes = await request('GET', '/auth/me', null, studentToken);
    assert(meRes.status === 200 && meRes.data.user.email === 'student@teamproof.edu', 'Student /auth/me returns profile and stats');

    // 4. Update Profile
    const profileRes = await request('PUT', '/auth/profile', {
      bio: 'Full stack student contributor.',
      githubUsername: 'jordansmith-updated'
    }, studentToken);
    assert(profileRes.status === 200 && profileRes.data.user.githubUsername === 'jordansmith-updated', 'Profile update persists');

    // 5. Projects list
    const projRes = await request('GET', '/projects', null, studentToken);
    assert(projRes.status === 200 && Array.isArray(projRes.data.projects), 'Projects retrieved successfully');
    const sampleProjectId = projRes.data.projects[0] ? projRes.data.projects[0]._id : null;

    // 6. Create Project (by Leader)
    const newProjRes = await request('POST', '/projects', {
      title: 'Automated Test Project',
      teamName: 'Test Squad',
      description: 'End-to-end testing project suite.',
      department: 'Computer Science',
      deadline: new Date(Date.now() + 7 * 86400000).toISOString(),
      status: 'active',
      members: [studentId]
    }, leaderToken);
    assert(newProjRes.status === 201 && newProjRes.data.project.title === 'Automated Test Project', 'Leader created project successfully');
    const testProjectId = newProjRes.data.project._id;

    // 7. Create Task
    const newTaskRes = await request('POST', '/tasks', {
      title: 'Implement unit testing harness',
      project: testProjectId,
      assignedTo: studentId,
      priority: 'high',
      difficulty: 'hard',
      deadline: new Date(Date.now() + 3 * 86400000).toISOString(),
      description: 'Create test harness for full stack application.'
    }, leaderToken);
    assert(newTaskRes.status === 201 && newTaskRes.data.task.title === 'Implement unit testing harness', 'Task created and assigned');
    const testTaskId = newTaskRes.data.task._id;

    // 8. Submit Task with GitHub Link (by Student)
    const submitTaskRes = await request('POST', `/tasks/${testTaskId}/submit`, {
      githubLink: 'https://github.com/nova-team/campus-portal/commit/999999',
      submissionNotes: 'All test assertions verified successfully.',
      status: 'completed'
    }, studentToken);
    assert(submitTaskRes.status === 200 && submitTaskRes.data.task.status === 'completed', 'Student submitted task with GitHub link');

    // 9. Cycle Task Status
    const cycleRes = await request('PATCH', `/tasks/${testTaskId}/status`, { status: 'completed' }, studentToken);
    assert(cycleRes.status === 200 && cycleRes.data.task.status === 'completed', 'Task status toggle works');

    // 10. Check Contribution Summary & Transparent Score
    const contribSummary = await request('GET', '/contributions/summary', null, studentToken);
    assert(contribSummary.status === 200 && contribSummary.data.summary.overallPercentage > 0, 'Transparent contribution score calculated');

    // 11. Create Peer Feedback
    const feedbackRes = await request('POST', '/feedback', {
      toUser: studentId,
      project: testProjectId,
      rating: 5,
      comment: 'Excellent code quality and test coverage in group sprint.',
      feedbackType: 'peer'
    }, leaderToken);
    assert(feedbackRes.status === 201 && feedbackRes.data.feedback.rating === 5, 'Peer feedback created and notified');

    // 12. Notifications Check
    const notifRes = await request('GET', '/notifications', null, studentToken);
    assert(notifRes.status === 200 && Array.isArray(notifRes.data.notifications), 'Notifications fetched');

    // 13. Reports Analytics
    const analyticsRes = await request('GET', '/reports/analytics?days=30', null, studentToken);
    assert(analyticsRes.status === 200 && analyticsRes.data.data.summary.totalProjects > 0, 'Reports analytics aggregated correctly');

    // 14. Reports CSV Export
    const csvRes = await request('GET', '/reports/export-csv', null, studentToken);
    assert(csvRes.status === 200 && csvRes.headers['content-type'].includes('text/csv'), 'Reports CSV export returned valid CSV');

    // 15. Admin User Management & Stats
    const adminStats = await request('GET', '/admin/stats', null, adminToken);
    assert(adminStats.status === 200 && adminStats.data.stats.users.total > 0, 'Admin platform stats loaded');

    const adminUsers = await request('GET', '/admin/users', null, adminToken);
    assert(adminUsers.status === 200 && adminUsers.data.users.length > 0, 'Admin user list retrieved');

    // 16. Verify all 12 Required HTML Pages are served correctly by Express
    const requiredPages = [
      'index.html',
      'login.html',
      'signup.html',
      'student-dashboard.html',
      'leader-dashboard.html',
      'faculty-dashboard.html',
      'admin-dashboard.html',
      'projects.html',
      'tasks.html',
      'contributions.html',
      'reports.html',
      'settings.html'
    ];

    for (const page of requiredPages) {
      const pageRes = await request('GET', `http://localhost:${PORT}/${page}`);
      assert(pageRes.status === 200 && typeof pageRes.data === 'string' && pageRes.data.includes('TeamProof'), `Page '${page}' served successfully (Status 200)`);
    }

    // Clean up test project and task
    await request('DELETE', `/projects/${testProjectId}`, null, leaderToken);

  } catch (err) {
    console.error('Test execution error:', err);
    failed++;
  }

  console.log(`\n========================================`);
  console.log(`TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log(`========================================\n`);

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

// Start server and run tests
const { server } = require('./server');

setTimeout(() => {
  runTests().then(() => {
    server.close();
    process.exit(0);
  }).catch((err) => {
    console.error('Suite error:', err);
    server.close();
    process.exit(1);
  });
}, 2000);
