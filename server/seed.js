/**
 * Seeds demo accounts and sample jobs into the configured MongoDB database.
 * Safe to run multiple times: existing users are kept and sample jobs are only
 * inserted when the demo employer has no jobs yet.
 *
 * Seed account names, emails, and passwords are read from SEED_* environment
 * variables (see .env.example). No default credentials are stored in source.
 *
 * Usage: npm run seed  (add -- --force to allow running with NODE_ENV=production)
 */
const mongoose = require("mongoose");
const { config, assertConfig } = require("./config/env");
const { connectDB } = require("./config/db");
const User = require("./models/User");
const Job = require("./models/Job");
const { parseSalary } = require("./utils/salary");
const { parseSkills } = require("./utils/skills");
const { defaultDeadline } = require("./utils/dates");

function requireSeedEnv(name) {
  const value = String(process.env[name] || "").trim();
  if (!value) {
    throw new Error(
      `Missing ${name}. Set the SEED_* account variables in your environment or .env before seeding (see .env.example).`
    );
  }
  return value;
}

function buildSeedAccount(prefix, role, defaults) {
  const password = requireSeedEnv(`SEED_${prefix}_PASSWORD`);
  if (config.env === "production" && password.length < 12) {
    throw new Error(`SEED_${prefix}_PASSWORD must be at least 12 characters in production.`);
  }

  return {
    ...defaults,
    name: requireSeedEnv(`SEED_${prefix}_NAME`),
    email: requireSeedEnv(`SEED_${prefix}_EMAIL`).toLowerCase(),
    password,
    role,
    // Seeded accounts are controlled by the operator and are ready to use.
    emailVerified: true
  };
}

async function ensureUser(data, log) {
  const existing = await User.findOne({ email: data.email });
  if (existing) {
    log(`User already exists: ${data.email}`);
    return existing;
  }
  const user = await User.create(data);
  log(`Created ${data.role}: ${data.email}`);
  return user;
}

/**
 * Inserts the demo employer, demo applicant and sample jobs if missing.
 * Expects an already-open Mongoose connection.
 */
async function seedDemoData({ log = console.log } = {}) {
  const employerData = buildSeedAccount("EMPLOYER", "employer", {
    companyName: "NextGen Labs",
    title: "Hiring Manager",
    location: "Bangalore",
    phone: "+91 98765 43210",
    website: "https://nextgenlabs.example",
    bio: "Scaling product and engineering teams across web and data roles."
  });

  const applicantData = buildSeedAccount("APPLICANT", "applicant", {
    title: "Frontend Developer",
    location: "Pune",
    phone: "+91 91234 56789",
    experience: "2 years",
    skills: ["HTML", "CSS", "JavaScript", "React", "Node.js"],
    bio: "Frontend developer focused on accessible product interfaces and performance."
  });

  // Admin seeding is intentionally disabled in production. Create production
  // admins through a controlled operator process, never from default creds.
  const adminData =
    config.env === "production"
      ? null
      : buildSeedAccount("ADMIN", "admin", {
          title: "Administrator",
          location: "Remote"
        });

  const employer = await ensureUser(employerData, log);
  const applicant = await ensureUser(applicantData, log);
  const admin = adminData ? await ensureUser(adminData, log) : null;

  if (config.env === "production") {
    log("Skipping admin account seeding in production.");
  }

  const existingJobs = await Job.countDocuments({ employer: employer._id });
  let insertedJobs = 0;

  if (existingJobs === 0) {
    const sampleJobs = [
      {
        title: "Frontend Developer",
        companyName: employerData.companyName,
        location: "Bangalore",
        type: "Full Time",
        category: "Frontend Development",
        experienceLevel: "Entry Level",
        salary: "8-12 LPA",
        description:
          "Build responsive, accessible product experiences with React and modern frontend tooling while collaborating closely with design and backend teams.",
        requirements: "React, JavaScript, CSS, API integration, Git",
        featured: true,
        deadline: defaultDeadline()
      },
      {
        title: "Backend Developer",
        companyName: employerData.companyName,
        location: "Hyderabad",
        type: "Full Time",
        category: "Backend Development",
        experienceLevel: "Mid Level",
        salary: "10-14 LPA",
        description:
          "Design and build REST APIs, data flows, and platform services for a high-growth product used by thousands of customers.",
        requirements: "Node.js, Express, MongoDB, REST APIs, Authentication",
        deadline: defaultDeadline()
      },
      {
        title: "Data Analyst Intern",
        companyName: employerData.companyName,
        location: "Remote",
        type: "Internship",
        category: "Data Science",
        experienceLevel: "Internship",
        salary: "30000/month",
        description:
          "Support the analytics team with dashboards, SQL reporting, and exploratory analysis to guide product and growth decisions.",
        requirements: "Python, SQL, Excel, Data Visualization, Statistics",
        deadline: defaultDeadline()
      }
    ].map((job) => {
      const { salaryMin, salaryMax } = parseSalary(job.salary);
      return {
        ...job,
        employer: employer._id,
        salaryMin,
        salaryMax,
        skills: parseSkills(job.requirements),
        status: "Open"
      };
    });

    await Job.insertMany(sampleJobs);
    insertedJobs = sampleJobs.length;
    log(`Inserted ${sampleJobs.length} sample jobs.`);
  } else {
    log("Sample jobs already exist; skipping job seeding.");
  }

  log("\nSeed accounts (credentials supplied through SEED_* environment variables):");
  log(`  Job seeker: ${applicantData.email}`);
  log(`  Recruiter : ${employerData.email}`);
  if (adminData) {
    log(`  Admin     : ${adminData.email}`);
  }

  return { employer, applicant, admin, insertedJobs };
}

async function main() {
  assertConfig();

  if (config.env === "production" && !process.argv.includes("--force")) {
    console.error(
      "Refusing to seed demo data with NODE_ENV=production. Re-run with `npm run seed -- --force` if you really want to."
    );
    process.exit(1);
  }

  await connectDB();
  await seedDemoData();
  await mongoose.disconnect();
}

if (require.main === module) {
  main().catch(async (error) => {
    console.error("Seeding failed:", error.message);
    try {
      await mongoose.disconnect();
    } catch (disconnectError) {
      // ignore
    }
    process.exit(1);
  });
}

module.exports = { seedDemoData };
