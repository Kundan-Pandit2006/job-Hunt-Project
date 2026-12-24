/**
 * Seeds demo accounts and sample jobs into the configured MongoDB database.
 * Safe to run multiple times: existing users are kept and sample jobs are only
 * inserted when the demo employer has no jobs yet.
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
  const employer = await ensureUser(
    {
      name: "Priya Sharma",
      email: "employer@jobhunt.com",
      password: "123456",
      role: "employer",
      companyName: "NextGen Labs",
      title: "Hiring Manager",
      location: "Bangalore",
      phone: "+91 98765 43210",
      website: "https://nextgenlabs.example",
      bio: "Scaling product and engineering teams across web and data roles."
    },
    log
  );

  const applicant = await ensureUser(
    {
      name: "Rohit Kumar",
      email: "applicant@jobhunt.com",
      password: "123456",
      role: "applicant",
      title: "Frontend Developer",
      location: "Pune",
      phone: "+91 91234 56789",
      experience: "2 years",
      skills: ["HTML", "CSS", "JavaScript", "React", "Node.js"],
      bio: "Frontend developer focused on accessible product interfaces and performance."
    },
    log
  );

  const admin = await ensureUser(
    {
      name: "Platform Admin",
      email: "admin@jobhunt.com",
      password: "123456",
      role: "admin",
      title: "Administrator",
      location: "Remote"
    },
    log
  );

  const existingJobs = await Job.countDocuments({ employer: employer._id });
  let insertedJobs = 0;

  if (existingJobs === 0) {
    const sampleJobs = [
      {
        title: "Frontend Developer",
        companyName: "NextGen Labs",
        location: "Bangalore",
        type: "Full Time",
        category: "Frontend Development",
        salary: "8-12 LPA",
        description:
          "Build responsive, accessible product experiences with React and modern frontend tooling while collaborating closely with design and backend teams.",
        requirements: "React, JavaScript, CSS, API integration, Git",
        featured: true,
        deadline: defaultDeadline()
      },
      {
        title: "Backend Developer",
        companyName: "NextGen Labs",
        location: "Hyderabad",
        type: "Full Time",
        category: "Backend Development",
        salary: "10-14 LPA",
        description:
          "Design and build REST APIs, data flows, and platform services for a high-growth product used by thousands of customers.",
        requirements: "Node.js, Express, MongoDB, REST APIs, Authentication",
        deadline: defaultDeadline()
      },
      {
        title: "Data Analyst Intern",
        companyName: "NextGen Labs",
        location: "Remote",
        type: "Internship",
        category: "Data Science",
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

  log("\nDemo accounts:");
  log("  Job seeker: applicant@jobhunt.com / 123456");
  log("  Recruiter : employer@jobhunt.com / 123456");
  log("  Admin     : admin@jobhunt.com / 123456");
  log("Change these passwords before using the app publicly.");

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
