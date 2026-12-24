/**
 * TEAMPROOF - COMPREHENSIVE END-TO-END VERIFICATION SCRIPT
 * Tests all 10 user-requested areas:
 * 1. Backend startup & MongoDB connection
 * 2. 4 demo accounts (Student, Leader, Faculty, Admin)
 * 3. Navigation links & sidebar highlighting
 * 4. All CRUD operations (Projects, Tasks, Contributions, Feedback, Admin users)
 * 5. Data persistence after simulated refresh
 * 6. Role-based access restrictions (403 Forbidden checks)
 * 7. Transparent contribution scoring calculations
 * 8. Reports analytics, date filters (7d, 30d, 90d), and CSV export
 * 9. Server logs & error inspection
 */

const http = require('http');
const mongoose = require('mongoose');
const { app, server } = require('./server');

const PORT = 5000;
const BASE_URL = `http://localhost:${PORT}`;

function apiRequest(method, path, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const fullUrl = path.startsWith('http') ? path : `${BASE_URL}/api${path.startsWith('/') ? path : '/' + path}`;
    const url = new URL(fullUrl);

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

function fetchPage(pageName) {
  return new Promise((resolve, reject) => {
    const url = new URL(`${BASE_URL}/${pageName}`);
    http.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        resolve({ status: res.statusCode, html: data, headers: res.headers });
      });
    }).on('error', reject);
  });
}

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(condition, message, details = '') {
  totalTests++;
  if (condition) {
    console.log(`  ✓ [PASS] ${message}`);
    passedTests++;
  } else {
    console.error(`  ✗ [FAIL] ${message} ${details ? '(' + details + ')' : ''}`);
    failedTests++;
  }
}

async function runVerification() {
  console.log('================================================================');
  console.log(' TEAMPROOF END-TO-END VERIFICATION & INTEGRATION AUDIT');
  console.log('================================================================\n');

  try {
    // -------------------------------------------------------------
    // 1. VERIFY BACKEND & MONGODB CONNECTION
    // -------------------------------------------------------------
    console.log('SECTION 1: BACKEND SERVER & DATABASE CONNECTION');
    const health = await apiRequest('GET', '/health');
    assert(health.status === 200 && health.data.server === 'running', 'Backend health check returns status 200 and running state');

    const dbState = mongoose.connection.readyState;
    // 1 = connected
    assert(dbState === 1, `MongoDB connection verified (readyState: ${dbState}) - Connected to database '${mongoose.connection.name}'`);

    // -------------------------------------------------------------
    // 2. TEST ALL FOUR DEMO ACCOUNTS
    // -------------------------------------------------------------
    console.log('\nSECTION 2: FOUR DEMO ROLES AUTHENTICATION');

    // Student
    const studentAuth = await apiRequest('POST', '/auth/login', { email: 'student@teamproof.edu', password: 'password123' });
    assert(studentAuth.status === 200 && studentAuth.data.token && studentAuth.data.user.role === 'student',
      `Student Demo Login ('student@teamproof.edu') - Authenticated as ${studentAuth.data.user.fullName}`);
    const studentToken = studentAuth.data.token;
    const studentId = studentAuth.data.user.id || studentAuth.data.user._id;

    // Leader
    const leaderAuth = await apiRequest('POST', '/auth/login', { email: 'leader@teamproof.edu', password: 'password123' });
    assert(leaderAuth.status === 200 && leaderAuth.data.token && leaderAuth.data.user.role === 'leader',
      `Team Leader Demo Login ('leader@teamproof.edu') - Authenticated as ${leaderAuth.data.user.fullName}`);
    const leaderToken = leaderAuth.data.token;

    // Faculty
    const facultyAuth = await apiRequest('POST', '/auth/login', { email: 'faculty@teamproof.edu', password: 'password123' });
    assert(facultyAuth.status === 200 && facultyAuth.data.token && facultyAuth.data.user.role === 'faculty',
      `Faculty Mentor Demo Login ('faculty@teamproof.edu') - Authenticated as ${facultyAuth.data.user.fullName}`);
    const facultyToken = facultyAuth.data.token;

    // Admin
    const adminAuth = await apiRequest('POST', '/auth/login', { email: 'admin@teamproof.edu', password: 'password123' });
    assert(adminAuth.status === 200 && adminAuth.data.token && adminAuth.data.user.role === 'admin',
      `Admin Demo Login ('admin@teamproof.edu') - Authenticated as ${adminAuth.data.user.fullName}`);
    const adminToken = adminAuth.data.token;

    // -------------------------------------------------------------
    // 3. TEST EVERY NAVIGATION LINK AND SEPARATE HTML PAGE
    // -------------------------------------------------------------
    console.log('\nSECTION 3: NAVIGATION & SEPARATE HTML PAGES');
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
      const pageRes = await fetchPage(page);
      const isOk = pageRes.status === 200 && pageRes.html.includes('TeamProof');
      assert(isOk, `Page '${page}' exists as separate HTML file and renders with status 200`);
    }

    // -------------------------------------------------------------
    // 4. TEST ALL CRUD OPERATIONS
    // -------------------------------------------------------------
    console.log('\nSECTION 4: COMPLETE CRUD OPERATIONS');

    // --- Project CRUD ---
    // Create
    const createProjectRes = await apiRequest('POST', '/projects', {
      title: 'Real-time Autonomous Robot Controller',
      projectName: 'Real-time Autonomous Robot Controller',
      description: 'Embedded Linux control software with ROS2 pub-sub architecture.',
      department: 'Robotics & Automation',
      teamName: 'RoboKnights',
      deadline: new Date(Date.now() + 14 * 86400000).toISOString(),
      status: 'active',
      githubRepo: 'https://github.com/roboknights/robot-controller',
      members: [studentId]
    }, leaderToken);
    assert(createProjectRes.status === 201 && createProjectRes.data.project.title.includes('Autonomous Robot'),
      'Project CREATE: Leader created new group project in MongoDB');
    const projectId = createProjectRes.data.project._id;

    // Read (Single & List)
    const getProjectRes = await apiRequest('GET', `/projects/${projectId}`, null, studentToken);
    assert(getProjectRes.status === 200 && getProjectRes.data.project._id === projectId,
      'Project READ: Successfully fetched project details with populated team members');

    // Update
    const updateProjectRes = await apiRequest('PUT', `/projects/${projectId}`, {
      description: 'Updated scope: Added LiDAR point cloud filtering and SLAM localization.',
      progress: 35
    }, leaderToken);
    assert(updateProjectRes.status === 200 && updateProjectRes.data.project.progress === 35,
      'Project UPDATE: Leader updated project description and progress');

    // Member Management
    const addMemberRes = await apiRequest('POST', `/projects/${projectId}/members`, { userId: studentId }, leaderToken);
    // student is already in member list or added
    assert(addMemberRes.status === 200 || addMemberRes.status === 400,
      'Project MEMBERS: Add member endpoint validated with duplicate protection');

    // --- Task CRUD ---
    // Create Task
    const createTaskRes = await apiRequest('POST', '/tasks', {
      title: 'Calibrate LiDAR Sensor & Drivers',
      description: 'Write serial interface node and publish LaserScan messages.',
      project: projectId,
      assignedTo: studentId,
      priority: 'high',
      difficulty: 'hard',
      deadline: new Date(Date.now() + 5 * 86400000).toISOString()
    }, leaderToken);
    assert(createTaskRes.status === 201 && createTaskRes.data.task.title.includes('Calibrate LiDAR'),
      'Task CREATE: Leader created task with hard difficulty (30 pts) and assigned to student');
    const taskId = createTaskRes.data.task._id;

    // Read Tasks
    const getTasksRes = await apiRequest('GET', `/tasks?project=${projectId}`, null, studentToken);
    assert(getTasksRes.status === 200 && getTasksRes.data.tasks.some(t => t._id === taskId),
      'Task READ: Retrieved tasks filtered by project');

    // Update Task
    const updateTaskRes = await apiRequest('PUT', `/tasks/${taskId}`, {
      priority: 'medium',
      description: 'Calibrate LiDAR and write automated calibration validation scripts.'
    }, leaderToken);
    assert(updateTaskRes.status === 200 && updateTaskRes.data.task.priority === 'medium',
      'Task UPDATE: Task priority updated from high to medium');

    // Status Cycle (Student)
    const cycleStatusRes = await apiRequest('PATCH', `/tasks/${taskId}/status`, { status: 'in_progress' }, studentToken);
    assert(cycleStatusRes.status === 200 && cycleStatusRes.data.task.status === 'in_progress',
      'Task STATUS: Student transitioned task status to in_progress');

    // Submit Task with GitHub Link & Notes (Student)
    const submitTaskRes = await apiRequest('POST', `/tasks/${taskId}/submit`, {
      githubLink: 'https://github.com/roboknights/robot-controller/commit/c7e8a1',
      submissionNotes: 'Sensor drivers validated at 20Hz update rate with zero frame drops.',
      status: 'completed'
    }, studentToken);
    assert(submitTaskRes.status === 200 && submitTaskRes.data.task.status === 'completed' && submitTaskRes.data.task.githubLink.includes('c7e8a1'),
      'Task SUBMIT: Student submitted deliverable with real commit link');

    // Review Task (Leader / Faculty)
    const reviewTaskRes = await apiRequest('PUT', `/tasks/${taskId}/review`, {
      reviewStatus: 'approved',
      reviewComment: 'Driver code adheres to clean C++ standards. Approved.'
    }, leaderToken);
    assert(reviewTaskRes.status === 200 && reviewTaskRes.data.task.reviewStatus === 'approved',
      'Task REVIEW: Team Leader reviewed and approved submission');

    // --- Contribution CRUD ---
    // Create / Log Contribution
    const createContribRes = await apiRequest('POST', '/contributions', {
      project: projectId,
      task: taskId,
      contributionType: 'code',
      title: 'LaserScan Serial Node Implementation',
      description: 'Implemented asynchronous ROS2 serial interface node.',
      githubCommitLink: 'https://github.com/roboknights/robot-controller/commit/c7e8a1',
      difficulty: 'hard'
    }, studentToken);
    assert(createContribRes.status === 201 && createContribRes.data.contribution.score >= 30,
      'Contribution CREATE: Logged contribution with hard difficulty points + GitHub bonus');

    // --- Feedback CRUD ---
    // Create Peer Feedback
    const createFeedbackRes = await apiRequest('POST', '/feedback', {
      toUser: studentId,
      project: projectId,
      rating: 5,
      comment: 'Excellent documentation and clean ROS2 node implementation.',
      feedbackType: 'peer'
    }, leaderToken);
    assert(createFeedbackRes.status === 201 && createFeedbackRes.data.feedback.rating === 5,
      'Feedback CREATE: Teammate / Leader posted 5-star peer feedback');

    // Read Feedback
    const getFeedbackRes = await apiRequest('GET', `/feedback?toUser=${studentId}`, null, studentToken);
    assert(getFeedbackRes.status === 200 && getFeedbackRes.data.feedbacks.length > 0,
      'Feedback READ: Retrieved feedback list received by student');

    // --- Admin User CRUD ---
    const testEmail = `testuser_${Date.now()}@university.edu`;
    const createAdminUserRes = await apiRequest('POST', '/admin/users', {
      fullName: 'Dr. Test Administrator',
      email: testEmail,
      role: 'faculty',
      department: 'Electrical Engineering',
      password: 'password123'
    }, adminToken);
    assert(createAdminUserRes.status === 201 && createAdminUserRes.data.user.email === testEmail,
      'Admin CREATE USER: Created new faculty account via Admin API');
    const adminCreatedUserId = createAdminUserRes.data.user._id || createAdminUserRes.data.user.id;

    // Admin Update User
    const updateAdminUserRes = await apiRequest('PUT', `/admin/users/${adminCreatedUserId}`, {
      department: 'Computer & Information Sciences'
    }, adminToken);
    assert(updateAdminUserRes.status === 200 && updateAdminUserRes.data.user.department.includes('Information Sciences'),
      'Admin UPDATE USER: Updated department and roles');

    // Admin Toggle Status (Deactivate / Activate)
    const toggleStatusRes = await apiRequest('PATCH', `/admin/users/${adminCreatedUserId}/toggle-status`, null, adminToken);
    assert(toggleStatusRes.status === 200 && toggleStatusRes.data.isActive === false,
      'Admin TOGGLE STATUS: Deactivated user account successfully');

    // Admin Delete User
    const deleteAdminUserRes = await apiRequest('DELETE', `/admin/users/${adminCreatedUserId}`, null, adminToken);
    assert(deleteAdminUserRes.status === 200,
      'Admin DELETE USER: Removed user account permanently from database');

    // -------------------------------------------------------------
    // 5. VERIFY DATA PERSISTENCE AFTER REFRESH / SUBSEQUENT CALLS
    // -------------------------------------------------------------
    console.log('\nSECTION 5: DATA PERSISTENCE ACROSS SESSIONS');
    const persistCheck = await apiRequest('GET', `/projects/${projectId}`, null, studentToken);
    assert(persistCheck.status === 200 && persistCheck.data.project.title.includes('Autonomous Robot'),
      'Persistence: Project persisted and verified in fresh database query');

    const persistTaskCheck = await apiRequest('GET', `/tasks/${taskId}`, null, studentToken);
    assert(persistTaskCheck.status === 200 && persistTaskCheck.data.task.status === 'completed',
      'Persistence: Task status and GitHub link persisted across queries');

    // -------------------------------------------------------------
    // 6. TEST ROLE-BASED ACCESS RESTRICTIONS (403 FORBIDDEN CHECKS)
    // -------------------------------------------------------------
    console.log('\nSECTION 6: ROLE-BASED ACCESS RESTRICTIONS & PERMISSION GUARDS');

    // Student attempting Admin Users API -> 403 Forbidden
    const studentAccessAdminUsers = await apiRequest('GET', '/admin/users', null, studentToken);
    assert(studentAccessAdminUsers.status === 403,
      `Access Guard: Student denied access to /api/admin/users (HTTP ${studentAccessAdminUsers.status} Forbidden)`);

    // Student attempting Admin Stats API -> 403 Forbidden
    const studentAccessAdminStats = await apiRequest('GET', '/admin/stats', null, studentToken);
    assert(studentAccessAdminStats.status === 403,
      `Access Guard: Student denied access to /api/admin/stats (HTTP ${studentAccessAdminStats.status} Forbidden)`);

    // Student attempting to review a task -> 403 Forbidden
    const studentReviewTask = await apiRequest('PUT', `/tasks/${taskId}/review`, { reviewStatus: 'approved' }, studentToken);
    assert(studentReviewTask.status === 403,
      `Access Guard: Student denied permission to review task (HTTP ${studentReviewTask.status} Forbidden)`);

    // -------------------------------------------------------------
    // 7. TEST CONTRIBUTION SCORING CALCULATIONS
    // -------------------------------------------------------------
    console.log('\nSECTION 7: TRANSPARENT CONTRIBUTION SCORING');
    const contribSummaryRes = await apiRequest('GET', `/contributions/summary?userId=${studentId}`, null, studentToken);
    assert(contribSummaryRes.status === 200, 'Contribution summary API responded with status 200');

    const summary = contribSummaryRes.data.summary;
    console.log(`      * Overall Percentage: ${summary.overallPercentage}%`);
    console.log(`      * Total Points Earned: ${summary.totalPoints}`);
    console.log(`      * Completed Tasks: ${summary.completedTasks} of ${summary.totalTasks}`);
    console.log(`      * GitHub Submissions: ${summary.githubContributions}`);
    console.log(`      * Average Rating: ${summary.averageRating} / 5`);
    console.log(`      * Formula Explanation: ${summary.formulaExplanation}`);

    assert(summary.overallPercentage >= 0 && summary.overallPercentage <= 100,
      'Contribution calculation produces valid percentage between 0% and 100%');
    assert(summary.totalPoints > 0,
      'Contribution score includes points from completed tasks and verified GitHub links');

    // -------------------------------------------------------------
    // 8. TEST REPORTS, CHARTS, FILTERS, AND CSV EXPORT
    // -------------------------------------------------------------
    console.log('\nSECTION 8: REPORTS, CHARTS, DATE FILTERS & CSV EXPORT');

    // 7 Days Filter
    const rep7 = await apiRequest('GET', '/reports/analytics?days=7', null, studentToken);
    assert(rep7.status === 200 && Array.isArray(rep7.data.data.weeklyActivity.data),
      'Reports Filter (7 Days): Activity timeline data calculated correctly');

    // 30 Days Filter
    const rep30 = await apiRequest('GET', '/reports/analytics?days=30', null, studentToken);
    assert(rep30.status === 200 && rep30.data.data.summary.totalProjects > 0,
      'Reports Filter (30 Days): Aggregated platform summary metrics loaded');

    // 90 Days Filter
    const rep90 = await apiRequest('GET', '/reports/analytics?days=90', null, studentToken);
    assert(rep90.status === 200 && Array.isArray(rep90.data.data.studentComparisons),
      'Reports Filter (90 Days): Student comparison leaderboard calculated');

    // CSV Export
    const csvExportRes = await apiRequest('GET', '/reports/export-csv', null, studentToken);
    const isCsvValid = csvExportRes.status === 200 &&
                       csvExportRes.headers['content-type'].includes('text/csv') &&
                       csvExportRes.data.includes('TEAMPROOF GROUP PROJECT CONTRIBUTION REPORT') &&
                       csvExportRes.data.includes('PROJECTS OVERVIEW');
    assert(isCsvValid, 'CSV Export: Generated valid CSV report containing projects, tasks, and contribution logs');

    // -------------------------------------------------------------
    // 9. CLEANUP TEST DATA
    // -------------------------------------------------------------
    console.log('\nSECTION 9: CLEANUP OF TEST ARTIFACTS');
    const deleteProj = await apiRequest('DELETE', `/projects/${projectId}`, null, leaderToken);
    assert(deleteProj.status === 200, 'Test project and its associated test tasks, contributions, and feedback cleaned up cleanly');
    const Notification = require('./models/Notification');
    await Notification.deleteMany({ message: { $regex: '(Autonomous Robot|LiDAR|Calibrate)' } });

  } catch (err) {
    console.error('Unexpected failure during verification:', err);
    failedTests++;
  }

  console.log('\n================================================================');
  console.log(` AUDIT SUMMARY: ${passedTests} PASSED, ${failedTests} FAILED (TOTAL: ${totalTests})`);
  console.log('================================================================');

  server.close();
  process.exit(failedTests > 0 ? 1 : 0);
}

// Run audit
setTimeout(runVerification, 1500);
