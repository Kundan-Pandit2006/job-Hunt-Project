const mongoose = require("mongoose");
const { REPORT_STATUSES } = require("../constants");

const reportSchema = new mongoose.Schema(
  {
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    job: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Job",
      required: true
    },
    reason: {
      type: String,
      required: [true, "Please describe why you are reporting this job."],
      trim: true,
      minlength: [5, "Reason must be at least 5 characters long."],
      maxlength: [500, "Reason cannot exceed 500 characters."]
    },
    status: {
      type: String,
      enum: REPORT_STATUSES,
      default: "Open"
    },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    resolutionNote: {
      type: String,
      default: "",
      trim: true,
      maxlength: 500
    },
    resolvedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

reportSchema.index({ status: 1, createdAt: -1 });
reportSchema.index({ job: 1, createdAt: -1 });
reportSchema.index({ reporter: 1, createdAt: -1 });

module.exports = mongoose.model("Report", reportSchema);
