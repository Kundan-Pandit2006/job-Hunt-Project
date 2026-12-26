const Job = require("../models/Job");
const Application = require("../models/Application");
const SavedJob = require("../models/SavedJob");
const Notification = require("../models/Notification");
const Report = require("../models/Report");
const { NOTIFICATION_TYPES } = require("../constants");

/**
 * Deletes a job together with its dependent records and notifies any applicants.
 * Admin deletion also removes reports filed against the job.
 */
async function deleteJobWithRelatedData(
  job,
  { removeReports = false, logPrefix = "job delete notification" } = {}
) {
  const applications = await Application.find({ job: job._id }).select("applicant").lean();

  const deleteOps = [
    Job.deleteOne({ _id: job._id }),
    Application.deleteMany({ job: job._id }),
    SavedJob.deleteMany({ job: job._id }),
    Notification.deleteMany({ job: job._id })
  ];
  if (removeReports) deleteOps.push(Report.deleteMany({ job: job._id }));
  await Promise.all(deleteOps);

  const uniqueApplicants = [...new Set(applications.map((item) => String(item.applicant)))];
  if (uniqueApplicants.length) {
    try {
      await Notification.insertMany(
        uniqueApplicants.map((applicantId) => ({
          recipient: applicantId,
          type: NOTIFICATION_TYPES.JOB_REMOVED,
          title: "Job posting removed",
          message: `The job "${job.title}" at ${job.companyName} is no longer available.`,
          job: null,
          application: null
        }))
      );
    } catch (error) {
      console.error(`[${logPrefix}]`, error.message);
    }
  }
}

module.exports = { deleteJobWithRelatedData };
