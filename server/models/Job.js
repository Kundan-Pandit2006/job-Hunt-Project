const mongoose = require("mongoose");
const { JOB_CATEGORIES, JOB_STATUSES, JOB_EXPERIENCE_LEVELS } = require("../constants");

const jobSchema = new mongoose.Schema(
  {
    employer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    title: {
      type: String,
      required: [true, "Job title is required."],
      trim: true,
      minlength: [2, "Job title must be at least 2 characters long."],
      maxlength: [120, "Job title cannot exceed 120 characters."]
    },
    companyName: {
      type: String,
      required: [true, "Company name is required."],
      trim: true,
      maxlength: [120, "Company name cannot exceed 120 characters."]
    },
    location: {
      type: String,
      required: [true, "Location is required."],
      trim: true,
      maxlength: [120, "Location cannot exceed 120 characters."]
    },
    type: {
      type: String,
      required: [true, "Job type is required."],
      trim: true,
      maxlength: [40, "Job type cannot exceed 40 characters."]
    },
    category: {
      type: String,
      required: [true, "Category is required."],
      enum: { values: JOB_CATEGORIES, message: "Invalid job category." }
    },
    experienceLevel: {
      type: String,
      enum: [...JOB_EXPERIENCE_LEVELS, "Not Specified"],
      default: "Not Specified",
      trim: true
    },
    salary: {
      type: String,
      default: "",
      trim: true,
      maxlength: [60, "Salary text cannot exceed 60 characters."]
    },
    salaryMin: { type: Number, default: null, min: 0 },
    salaryMax: { type: Number, default: null, min: 0 },
    description: {
      type: String,
      required: [true, "Job description is required."],
      trim: true,
      minlength: [20, "Description must be at least 20 characters long."],
      maxlength: [5000, "Description cannot exceed 5000 characters."]
    },
    requirements: {
      type: String,
      required: [true, "Requirements are required."],
      trim: true,
      minlength: [2, "Requirements must be at least 2 characters long."],
      maxlength: [3000, "Requirements cannot exceed 3000 characters."]
    },
    skills: { type: [String], default: [] },
    status: {
      type: String,
      enum: JOB_STATUSES,
      default: "Open"
    },
    // Moderation: flagged jobs are hidden from public listings until reviewed.
    flagged: { type: Boolean, default: false },
    flaggedReason: { type: String, default: "", trim: true, maxlength: 300 },
    // Admin-curated highlight shown on job cards.
    featured: { type: Boolean, default: false },
    deadline: {
      type: Date,
      required: [true, "Application deadline is required."]
    }
  },
  { timestamps: true }
);

jobSchema.index({ status: 1, deadline: 1, createdAt: -1 });
jobSchema.index({ employer: 1, createdAt: -1 });
jobSchema.index({ employer: 1, status: 1, deadline: 1 });
jobSchema.index({ category: 1, status: 1 });
jobSchema.index({ status: 1, flagged: 1, deadline: 1, createdAt: -1 });
jobSchema.index({ status: 1, experienceLevel: 1, createdAt: -1 });
jobSchema.index({ status: 1, type: 1, createdAt: -1 });
jobSchema.index({ status: 1, salaryMax: -1, createdAt: -1 });
jobSchema.index({ flagged: 1, createdAt: -1 });
jobSchema.index({ featured: 1, createdAt: -1 });
jobSchema.index(
  { title: "text", companyName: "text", location: "text", description: "text", requirements: "text" },
  {
    weights: { title: 5, companyName: 3, location: 2, requirements: 1, description: 1 },
    name: "JobTextIndex"
  }
);

module.exports = mongoose.model("Job", jobSchema);
