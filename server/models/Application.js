const mongoose = require("mongoose");
const { APPLICATION_STATUSES } = require("../constants");

const timelineSchema = new mongoose.Schema(
  {
    status: { type: String, enum: APPLICATION_STATUSES, required: true },
    changedAt: { type: Date, default: Date.now },
    note: { type: String, default: "", trim: true, maxlength: 500 }
  },
  { _id: false }
);

const applicationSchema = new mongoose.Schema(
  {
    job: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Job",
      required: true
    },
    applicant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    // Denormalised job owner for fast, secure employer queries.
    employer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    status: {
      type: String,
      enum: APPLICATION_STATUSES,
      default: "Applied"
    },
    coverLetter: {
      type: String,
      default: "",
      trim: true,
      maxlength: 2000
    },
    timeline: { type: [timelineSchema], default: [] }
  },
  { timestamps: true }
);

// One application per applicant per job (also enforced in the controller).
applicationSchema.index({ job: 1, applicant: 1 }, { unique: true });
applicationSchema.index({ applicant: 1, createdAt: -1 });
applicationSchema.index({ employer: 1, createdAt: -1 });
applicationSchema.index({ employer: 1, status: 1 });
applicationSchema.index({ job: 1, status: 1 });

module.exports = mongoose.model("Application", applicationSchema);
