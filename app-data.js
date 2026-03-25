const JobPortalStore = (() => {
  const DATA_KEY = "jobPortalData";
  const SESSION_KEY = "jobPortalSession";

  function createId(prefix) {
    return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
  }

  function seedData() {
    const employerId = createId("user");
    const applicantId = createId("user");
    const data = {
      users: [
        {
          id: employerId,
          role: "employer",
          name: "Priya Sharma",
          email: "employer@jobhunt.com",
          password: "123456",
          companyName: "NextGen Labs",
          title: "Hiring Manager",
          location: "Bangalore",
          phone: "+91 98765 43210",
          website: "https://nextgenlabs.example",
          bio: "Scaling product and engineering teams across web and data roles."
        },
        {
          id: applicantId,
          role: "applicant",
          name: "Rohit Kumar",
          email: "applicant@jobhunt.com",
          password: "123456",
          title: "Frontend Developer",
          location: "Pune",
          phone: "+91 91234 56789",
          skills: "HTML, CSS, JavaScript, React",
          experience: "2 years",
          bio: "Frontend developer focused on accessible product interfaces and performance."
        }
      ],
      jobs: [],
      applications: []
    };

    const seededJobs = [
      {
        id: createId("job"),
        employerId,
        title: "Frontend Developer",
        companyName: "NextGen Labs",
        location: "Bangalore",
        type: "Full Time",
        salary: "8-12 LPA",
        description: "Build responsive product experiences with React and modern frontend tooling.",
        requirements: "React, JavaScript, CSS, API integration",
        status: "Open",
        createdAt: new Date().toISOString()
      },
      {
        id: createId("job"),
        employerId,
        title: "Backend Developer",
        companyName: "NextGen Labs",
        location: "Hyderabad",
        type: "Full Time",
        salary: "10-14 LPA",
        description: "Work on APIs, data flows, and platform services for a high-growth product.",
        requirements: "Node.js, databases, REST APIs",
        status: "Open",
        createdAt: new Date(Date.now() - 86400000).toISOString()
      }
    ];

    data.jobs = seededJobs;
    data.applications = [
      {
        id: createId("application"),
        jobId: seededJobs[0].id,
        applicantId,
        status: "Under Review",
        appliedAt: new Date().toISOString()
      }
    ];

    return data;
  }

  function ensureData() {
    const existing = localStorage.getItem(DATA_KEY);
    if (!existing) {
      localStorage.setItem(DATA_KEY, JSON.stringify(seedData()));
    }
    return readData();
  }

  function readData() {
    return JSON.parse(localStorage.getItem(DATA_KEY));
  }

  function writeData(data) {
    localStorage.setItem(DATA_KEY, JSON.stringify(data));
    return data;
  }

  function getSession() {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
  }

  function setSession(userId) {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ userId }));
  }

  function clearSession() {
    localStorage.removeItem(SESSION_KEY);
  }

  function getCurrentUser() {
    const session = getSession();
    if (!session) {
      return null;
    }
    const data = ensureData();
    return data.users.find((user) => user.id === session.userId) || null;
  }

  function registerUser(payload) {
    const data = ensureData();
    const email = payload.email.trim().toLowerCase();
    if (data.users.some((user) => user.email.toLowerCase() === email)) {
      return { ok: false, message: "Account already exists for this email." };
    }

    const user = {
      id: createId("user"),
      role: payload.role,
      name: payload.name.trim(),
      email,
      password: payload.password,
      title: payload.role === "applicant" ? "Job Seeker" : "Hiring Manager",
      companyName: payload.role === "employer" ? payload.name.trim() : "",
      location: "",
      phone: "",
      website: "",
      skills: "",
      experience: "",
      bio: ""
    };

    data.users.push(user);
    writeData(data);
    setSession(user.id);
    return { ok: true, user };
  }

  function loginUser(email, password) {
    const data = ensureData();
    const normalizedEmail = email.trim().toLowerCase();
    const user = data.users.find(
      (item) => item.email.toLowerCase() === normalizedEmail && item.password === password
    );

    if (!user) {
      return { ok: false, message: "Invalid email or password." };
    }

    setSession(user.id);
    return { ok: true, user };
  }

  function logoutUser() {
    clearSession();
  }

  function updateUserProfile(userId, updates) {
    const data = ensureData();
    const user = data.users.find((item) => item.id === userId);
    if (!user) {
      return null;
    }

    Object.assign(user, updates);
    writeData(data);
    return user;
  }

  function getJobs() {
    const data = ensureData();
    return [...data.jobs].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  function createJob(employerId, payload) {
    const data = ensureData();
    const employer = data.users.find((user) => user.id === employerId && user.role === "employer");
    if (!employer) {
      return null;
    }

    const job = {
      id: createId("job"),
      employerId,
      title: payload.title.trim(),
      companyName: payload.companyName.trim() || employer.companyName || employer.name,
      location: payload.location.trim(),
      type: payload.type.trim(),
      salary: payload.salary.trim(),
      description: payload.description.trim(),
      requirements: payload.requirements.trim(),
      status: "Open",
      createdAt: new Date().toISOString()
    };

    data.jobs.push(job);
    writeData(data);
    return job;
  }

  function updateJob(jobId, employerId, updates) {
    const data = ensureData();
    const job = data.jobs.find((item) => item.id === jobId && item.employerId === employerId);
    if (!job) {
      return null;
    }

    Object.assign(job, updates);
    writeData(data);
    return job;
  }

  function applyToJob(jobId, applicantId) {
    const data = ensureData();
    const job = data.jobs.find((item) => item.id === jobId && item.status === "Open");
    if (!job) {
      return { ok: false, message: "This job is not available for applications." };
    }

    const existing = data.applications.find(
      (item) => item.jobId === jobId && item.applicantId === applicantId
    );
    if (existing) {
      return { ok: false, message: "You already applied for this job." };
    }

    const application = {
      id: createId("application"),
      jobId,
      applicantId,
      status: "Applied",
      appliedAt: new Date().toISOString()
    };

    data.applications.push(application);
    writeData(data);
    return { ok: true, application, message: "Application submitted." };
  }

  function updateApplicationStatus(applicationId, employerId, status) {
    const data = ensureData();
    const application = data.applications.find((item) => item.id === applicationId);
    const job = application ? data.jobs.find((item) => item.id === application.jobId) : null;

    if (!application || !job || job.employerId !== employerId) {
      return null;
    }

    application.status = status;
    writeData(data);
    return application;
  }

  function getApplicantApplications(applicantId) {
    const data = ensureData();
    return data.applications
      .filter((item) => item.applicantId === applicantId)
      .map((application) => ({
        ...application,
        job: data.jobs.find((job) => job.id === application.jobId)
      }))
      .filter((item) => item.job)
      .sort((a, b) => new Date(b.appliedAt) - new Date(a.appliedAt));
  }

  function getEmployerJobs(employerId) {
    return getJobs().filter((job) => job.employerId === employerId);
  }

  function getEmployerApplications(employerId) {
    const data = ensureData();
    return data.applications
      .map((application) => {
        const job = data.jobs.find((item) => item.id === application.jobId);
        const applicant = data.users.find((item) => item.id === application.applicantId);
        return { ...application, job, applicant };
      })
      .filter((item) => item.job && item.applicant && item.job.employerId === employerId)
      .sort((a, b) => new Date(b.appliedAt) - new Date(a.appliedAt));
  }

  function getDashboardPath(user) {
    if (!user) {
      return "login.html";
    }
    return user.role === "employer" ? "employer-dashboard.html" : "Applicant-dashboard.html";
  }

  ensureData();

  return {
    ensureData,
    getCurrentUser,
    registerUser,
    loginUser,
    logoutUser,
    updateUserProfile,
    getJobs,
    createJob,
    updateJob,
    applyToJob,
    updateApplicationStatus,
    getApplicantApplications,
    getEmployerJobs,
    getEmployerApplications,
    getDashboardPath
  };
})();
