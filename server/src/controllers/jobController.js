import mongoose from "mongoose";
import Job from "../models/Job.js";
import JobApplication from "../models/JobApplication.js";
import User from "../models/User.js";

// Helpers

const errorResponse = (res, status, code, message) => {
  return res.status(status).json({
    success: false,
    error: {
      code,
      message,
    },
  });
};

const trimText = (value) => (typeof value === "string" ? value.trim() : "");

const isValidObjectId = (value) => mongoose.Types.ObjectId.isValid(value);

const parseIntParam = (value, { defaultValue, min, max }) => {
  const n = Number.parseInt(String(value ?? ""), 10);
  if (!Number.isFinite(n)) return defaultValue;
  if (typeof min === "number" && n < min) return min;
  if (typeof max === "number" && n > max) return max;
  return n;
};

const toDate = (value) => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date;
};

const toDateOnlyString = (value) => {
  const date = toDate(value);
  if (!date) return null;
  return date.toISOString().split("T")[0];
};

const getUtcEndOfDay = (value) => {
  const date = toDate(value);
  if (!date) return null;
  return new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate(),
      23,
      59,
      59,
      999
    )
  );
};

const getActor = (req) => {
  const user = req.user || null;

  return {
    id: user?._id?.toString?.() || user?.id?.toString?.() || null,
    name: trimText(user?.name),
    role: trimText(user?.role).toLowerCase() || null,
    companyName: trimText(user?.companyName),
  };
};

const canManageJob = (actor, job) => {
  if (!actor?.id) return false;
  if (actor.role === "admin") return true;
  return actor.id === (job?.postedByUserId?.toString?.() || "");
};

const normalizeRequirements = (value) => {
  if (value === undefined) return null;

  if (value === null || value === "") return [];

  if (Array.isArray(value)) {
    const out = [];
    for (const raw of value) {
      const t = trimText(raw);
      if (!t) continue;
      out.push(t);
    }
    return out;
  }

  if (typeof value === "string") {
    const t = trimText(value);
    return t ? [t] : [];
  }

  return { error: "requirements must be a string or an array of strings" };
};

const jobTypeValues = ["Full-time", "Part-time", "Contract", "Internship"];

const toJobDTO = (job) => {
  const requirementsList = Array.isArray(job?.requirements) ? job.requirements : [];

  return {
    id: job._id.toString(),
    title: job.title,
    company: job.company,
    description: job.description,
    type: job.type,
    jobSource: job.jobSource || "company",
    externalLink: job.externalLink || "",
    department: job.department || "",
    location: job.location,
    requirements: requirementsList.join("\n"),
    requirementsList,
    deadline: toDateOnlyString(job.deadline),
    deadlineAt: job.deadline ? toDate(job.deadline)?.toISOString?.() || null : null,
    status: job.status ?? null,
    postedByUserId: job.postedByUserId?.toString?.() || null,
    postedByName: job.postedByName || null,
    postedBy: job.postedByName || null,
    applications: typeof job.applications === "number" ? job.applications : 0,
    postedDate: toDateOnlyString(job.createdAt),
    createdAt: job.createdAt ?? null,
    updatedAt: job.updatedAt ?? null,
  };
};

const toApplicantDTO = (user) => {
  const id = user?._id?.toString?.() || user?.id?.toString?.() || null;

  return {
    id,
    name: user?.name || null,
    email: user?.email || null,
    role: user?.role || null,
    faculty: user?.faculty || null,
    graduationYear:
      typeof user?.graduationYear === "number" ? user.graduationYear : null,
    gpa: typeof user?.gpa === "number" ? user.gpa : null,
    major: user?.major || null,
    companyName: user?.companyName || null,
    company: user?.company || null,
    jobTitle: user?.jobTitle || null,
    bio: user?.bio || null,
    phone: user?.phone || null,
    linkedin: user?.linkedin || null,
    location: user?.location || null,
    skills: Array.isArray(user?.skills) ? user.skills : [],
    achievements: Array.isArray(user?.achievements) ? user.achievements : [],
    avatar: user?.avatar ?? null,
    profileImage: user?.avatar ?? null,
  };
};

const toApplicationDTO = (application, { applicant } = {}) => {
  return {
    id: application._id.toString(),
    jobId: application.jobId?.toString?.() || null,
    applicantId: application.applicantId?.toString?.() || null,
    status: application.status || "pending",
    appliedAt: application.appliedAt ?? null,
    applicant: applicant ? toApplicantDTO(applicant) : undefined,
  };
};

// Endpoints

export const listJobs = async (req, res) => {
  try {
    const limit = parseIntParam(req.query?.limit, {
      defaultValue: 100,
      min: 1,
      max: 500,
    });

    const type = trimText(req.query?.type);
    const status = trimText(req.query?.status).toLowerCase();

    const query = {};
    if (type) query.type = type;
    if (status && ["open", "closed"].includes(status)) query.status = status;

    const jobs = await Job.find(query).sort({ createdAt: -1 }).limit(limit).lean();

    const allApps = await JobApplication.find().lean();
    const applicantIds = [...new Set(allApps.map(a => a.applicantId?.toString()).filter(Boolean))];
    const existingUsers = await User.find({ _id: { $in: applicantIds } }).select('_id').lean();
    const existingUserIds = new Set(existingUsers.map(u => u._id.toString()));
    
    // find applications that belong to deleted users
    const ghostApps = allApps.filter(app => !existingUserIds.has(app.applicantId?.toString()));
    
    if (ghostApps.length > 0) {
      const ghostAppIds = ghostApps.map(app => app._id);
      
      // delete ghost applications permanently
      await JobApplication.deleteMany({ _id: { $in: ghostAppIds } });
      
      // recalculate job application counters for affected jobs
      const affectedJobIds = [...new Set(ghostApps.map(app => app.jobId?.toString()).filter(Boolean))];
      for (const jId of affectedJobIds) {
        const actualCount = await JobApplication.countDocuments({ jobId: jId });
        await Job.updateOne({ _id: jId }, { applications: actualCount });
        
        //uUpdate the counter in the current response 
        const jobInRes = jobs.find(j => j._id.toString() === jId);
        if (jobInRes) jobInRes.applications = actualCount;
      }
    }

    return res.status(200).json({
      success: true,
      data: jobs.map(toJobDTO),
    });
  } catch (_error) {
    return errorResponse(res, 500, "INTERNAL_SERVER_ERROR", "Failed to list jobs");
  }
};

export const createJob = async (req, res) => {
  try {
    const actor = getActor(req);
    if (!actor.id) {
      return errorResponse(res, 401, "UNAUTHORIZED", "Authentication required");
    }

    if (!actor.role || !["admin", "company"].includes(actor.role)) {
      return errorResponse(
        res,
        403,
        "FORBIDDEN",
        "You do not have permission to create jobs"
      );
    }

    const body = req.body && typeof req.body === "object" ? req.body : {};

    const title = trimText(body.title);
    const description = trimText(body.description);
    const type = trimText(body.type);
    const location = trimText(body.location);
    const jobSource = trimText(body.jobSource) || (actor.role === "company" ? "company" : "internal");
    const externalLink = trimText(body.externalLink);
    const department = trimText(body.department);
    const companyFromBody = trimText(body.company);
    const company = companyFromBody || (actor.role === "company" ? actor.companyName : "");

    const deadline = toDate(body.deadline);

    if (!title) return errorResponse(res, 400, "VALIDATION_ERROR", "title is required");
    if (!company) return errorResponse(res, 400, "VALIDATION_ERROR", "company is required");
    if (!description) return errorResponse(res, 400, "VALIDATION_ERROR", "description is required");
    if (!type) return errorResponse(res, 400, "VALIDATION_ERROR", "type is required");
    if (!jobTypeValues.includes(type)) return errorResponse(res, 400, "VALIDATION_ERROR", "type is invalid");
    if (!location) return errorResponse(res, 400, "VALIDATION_ERROR", "location is required");
    if (jobSource === "external" && !externalLink) return errorResponse(res, 400, "VALIDATION_ERROR", "External link is required for external jobs");

    const normalizedRequirements = normalizeRequirements(body.requirements);
    if (normalizedRequirements && normalizedRequirements.error) {
      return errorResponse(res, 400, "VALIDATION_ERROR", normalizedRequirements.error);
    }

    const postedByName =
      actor.role === "company" && actor.companyName ? actor.companyName : actor.name;

    if (!postedByName) {
      return errorResponse(res, 400, "VALIDATION_ERROR", "Invalid user name");
    }

    const job = await Job.create({
      title,
      company,
      department,
      description,
      type,
      location,
      jobSource,
      externalLink,
      requirements: Array.isArray(normalizedRequirements)
        ? normalizedRequirements
        : [],
      deadline,
      postedByUserId: actor.id,
      postedByName,
      applications: 0,
      status: "open",
    });

    return res.status(201).json({
      success: true,
      data: toJobDTO(job),
    });
  } catch (error) {
    if (error?.name === "ValidationError") {
      return errorResponse(res, 400, "VALIDATION_ERROR", "Invalid job data");
    }

    return errorResponse(res, 500, "INTERNAL_SERVER_ERROR", "Failed to create job");
  }
};

export const updateJob = async (req, res) => {
  try {
    const actor = getActor(req);
    if (!actor.id) {
      return errorResponse(res, 401, "UNAUTHORIZED", "Authentication required");
    }

    if (!actor.role || !["admin", "company"].includes(actor.role)) {
      return errorResponse(
        res,
        403,
        "FORBIDDEN",
        "You do not have permission to update jobs"
      );
    }

    const { jobId } = req.params;
    if (!isValidObjectId(jobId)) {
      return errorResponse(res, 400, "INVALID_JOB_ID", "jobId is invalid");
    }

    const job = await Job.findById(jobId);
    if (!job) {
      return errorResponse(res, 404, "NOT_FOUND", "Job not found");
    }

    if (!canManageJob(actor, job)) {
      return errorResponse(
        res,
        403,
        "FORBIDDEN",
        "You do not have permission to update this job"
      );
    }

    // prevent admin from editing jobs posted by companies
    if (actor.role === "admin" && job.jobSource === "company") {
      return errorResponse(
        res,
        403,
        "FORBIDDEN",
        "Admins cannot edit jobs posted by companies."
      );
    }

    const body = req.body && typeof req.body === "object" ? req.body : {};
    const has = (key) => Object.hasOwn(body, key);

    const updates = {};

    if (has("title")) {
      const title = trimText(body.title);
      if (!title) return errorResponse(res, 400, "VALIDATION_ERROR", "title cannot be empty");
      updates.title = title;
    }

    if (has("company")) {
      const company = trimText(body.company);
      if (!company) return errorResponse(res, 400, "VALIDATION_ERROR", "company cannot be empty");
      updates.company = company;
    }

    if (has("description")) {
      const description = trimText(body.description);
      if (!description) return errorResponse(res, 400, "VALIDATION_ERROR", "description cannot be empty");
      updates.description = description;
    }

    if (has("type")) {
      const type = trimText(body.type);
      if (!type) return errorResponse(res, 400, "VALIDATION_ERROR", "type cannot be empty");
      if (!jobTypeValues.includes(type)) return errorResponse(res, 400, "VALIDATION_ERROR", "type is invalid");
      updates.type = type;
    }
    
    if (has("jobSource")) updates.jobSource = trimText(body.jobSource);
    if (has("externalLink")) updates.externalLink = trimText(body.externalLink);
    if (has("department")) updates.department = trimText(body.department);

    if (has("location")) {
      const location = trimText(body.location);
      if (!location) return errorResponse(res, 400, "VALIDATION_ERROR", "location cannot be empty");
      updates.location = location;
    }

    if (has("requirements")) {
      const normalized = normalizeRequirements(body.requirements);
      if (normalized && normalized.error) {
        return errorResponse(res, 400, "VALIDATION_ERROR", normalized.error);
      }
      updates.requirements = Array.isArray(normalized) ? normalized : [];
    }

    if (has("deadline")) {
      updates.deadline = body.deadline ? toDate(body.deadline) : null;
    }

    if (has("status")) {
      const status = trimText(body.status).toLowerCase();
      if (!status) return errorResponse(res, 400, "VALIDATION_ERROR", "status cannot be empty");
      if (!["open", "closed"].includes(status)) return errorResponse(res, 400, "VALIDATION_ERROR", "status is invalid");
      updates.status = status;
    }

    if (Object.keys(updates).length === 0) {
      return errorResponse(res, 400, "VALIDATION_ERROR", "No valid fields to update");
    }

    Object.assign(job, updates);
    await job.save();

    return res.status(200).json({
      success: true,
      data: toJobDTO(job),
    });
  } catch (error) {
    if (error?.name === "ValidationError") {
      return errorResponse(res, 400, "VALIDATION_ERROR", "Invalid job data");
    }

    return errorResponse(res, 500, "INTERNAL_SERVER_ERROR", "Failed to update job");
  }
};

export const deleteJob = async (req, res) => {
  try {
    const actor = getActor(req);
    if (!actor.id) {
      return errorResponse(res, 401, "UNAUTHORIZED", "Authentication required");
    }

    if (!actor.role || !["admin", "company"].includes(actor.role)) {
      return errorResponse(
        res,
        403,
        "FORBIDDEN",
        "You do not have permission to delete jobs"
      );
    }

    const { jobId } = req.params;
    if (!isValidObjectId(jobId)) {
      return errorResponse(res, 400, "INVALID_JOB_ID", "jobId is invalid");
    }

    const job = await Job.findById(jobId);
    if (!job) {
      return errorResponse(res, 404, "NOT_FOUND", "Job not found");
    }

    if (!canManageJob(actor, job)) {
      return errorResponse(
        res,
        403,
        "FORBIDDEN",
        "You do not have permission to delete this job"
      );
    }

    await Promise.all([
      JobApplication.deleteMany({ jobId: job._id }),
      job.deleteOne(),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        id: jobId,
        deleted: true,
      },
    });
  } catch (_error) {
    return errorResponse(res, 500, "INTERNAL_SERVER_ERROR", "Failed to delete job");
  }
};

export const applyToJob = async (req, res) => {
  try {
    const actor = getActor(req);
    if (!actor.id) {
      return errorResponse(res, 401, "UNAUTHORIZED", "Authentication required");
    }

    if (actor.role !== "alumni") {
      return errorResponse(
        res,
        403,
        "FORBIDDEN",
        "Only alumni can apply to jobs"
      );
    }

    const { jobId } = req.params;
    if (!isValidObjectId(jobId)) {
      return errorResponse(res, 400, "INVALID_JOB_ID", "jobId is invalid");
    }

    const job = await Job.findById(jobId).lean();
    if (!job) {
      return errorResponse(res, 404, "NOT_FOUND", "Job not found");
    }

    if (job.jobSource === "external") {
      return errorResponse(res, 400, "INVALID_OPERATION", "Cannot apply internally to external opportunities");
    }

    if ((job.status || "open").toLowerCase() !== "open") {
      return errorResponse(res, 409, "JOB_CLOSED", "This job is closed");
    }

    const deadlineEnd = getUtcEndOfDay(job.deadline);
    if (deadlineEnd && Date.now() > deadlineEnd.getTime()) {
      return errorResponse(
        res,
        409,
        "DEADLINE_PASSED",
        "The application deadline has passed"
      );
    }

    let application;
    try {
      application = await JobApplication.create({
        jobId,
        applicantId: actor.id,
        status: "pending",
      });
    } catch (error) {
      if (error?.code === 11000) {
        return errorResponse(
          res,
          409,
          "ALREADY_APPLIED",
          "You have already applied to this job"
        );
      }
      throw error;
    }
    
    const updatedJob = await Job.findByIdAndUpdate(
      jobId,
      { $inc: { applications: 1 } },
      { new: true }
    ).lean();

    return res.status(201).json({
      success: true,
      data: {
        application: toApplicationDTO(application),
        job: updatedJob ? toJobDTO(updatedJob) : toJobDTO(job),
      },
    });
  } catch (_error) {
    return errorResponse(res, 500, "INTERNAL_SERVER_ERROR", "Failed to apply to job");
  }
};

export const listJobApplicants = async (req, res) => {
  try {
    const actor = getActor(req);
    if (!actor.id) {
      return errorResponse(res, 401, "UNAUTHORIZED", "Authentication required");
    }

    if (!actor.role || !["admin", "company"].includes(actor.role)) {
      return errorResponse(
        res,
        403,
        "FORBIDDEN",
        "You do not have permission to view applicants"
      );
    }

    const { jobId } = req.params;
    if (!isValidObjectId(jobId)) {
      return errorResponse(res, 400, "INVALID_JOB_ID", "jobId is invalid");
    }

    const job = await Job.findById(jobId).lean();
    if (!job) {
      return errorResponse(res, 404, "NOT_FOUND", "Job not found");
    }

    if (!canManageJob(actor, job)) {
      return errorResponse(
        res,
        403,
        "FORBIDDEN",
        "You do not have permission to view applicants for this job"
      );
    }

    const limit = parseIntParam(req.query?.limit, {
      defaultValue: 200,
      min: 1,
      max: 500,
    });

    const applications = await JobApplication.find({ jobId })
      .sort({ appliedAt: -1 })
      .limit(limit)
      .lean();

    if (applications.length === 0) {
      return res.status(200).json({
        success: true,
        data: [],
      });
    }

    const applicantIds = [
      ...new Set(applications.map((a) => a.applicantId?.toString?.()).filter(Boolean)),
    ];

    const users = await User.find({ _id: { $in: applicantIds } }).lean();
    const userById = new Map(users.map((u) => [u._id.toString(), u]));
    const data = applications.map((app) => {
    const applicantId = app.applicantId?.toString?.() || null;
    const applicant = applicantId ? userById.get(applicantId) : null;
    if (!applicant) return null; 
      return toApplicationDTO(app, { applicant });
    }).filter(Boolean);

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (_error) {
    return errorResponse(
      res,
      500,
      "INTERNAL_SERVER_ERROR",
      "Failed to list job applicants"
    );
  }
};

export const acceptJobApplicant = async (req, res) => {
  try {
    const actor = getActor(req);
    if (!actor.id) {
      return errorResponse(res, 401, "UNAUTHORIZED", "Authentication required");
    }

    if (!actor.role || !["admin", "company"].includes(actor.role)) {
      return errorResponse(
        res,
        403,
        "FORBIDDEN",
        "You do not have permission to update applicants"
      );
    }

    const { jobId, applicationId } = req.params;
    if (!isValidObjectId(jobId)) return errorResponse(res, 400, "INVALID_JOB_ID", "jobId is invalid");
    if (!isValidObjectId(applicationId)) return errorResponse(res, 400, "INVALID_APPLICATION_ID", "applicationId is invalid");

    const job = await Job.findById(jobId).lean();
    if (!job) return errorResponse(res, 404, "NOT_FOUND", "Job not found");

    const jobPosterId = job.postedByUserId?.toString?.() || "";
    if (actor.id !== jobPosterId) return errorResponse(res, 403, "FORBIDDEN", "You do not have permission to update applicants for this job");

    const application = await JobApplication.findOne({ _id: applicationId, jobId });
    if (!application) return errorResponse(res, 404, "NOT_FOUND", "Application not found");

    application.status = "accepted";
    await application.save();

    const applicant = await User.findById(application.applicantId).lean();

    return res.status(200).json({
      success: true,
      data: {
        application: toApplicationDTO(application.toObject(), {
          applicant: applicant || undefined,
        }),
      },
    });
  } catch (_error) {
    return errorResponse(res, 500, "INTERNAL_SERVER_ERROR", "Failed to accept applicant");
  }
};

export const getAcceptedPlacements = async (req, res) => {
  try {
    const actor = getActor(req);
    if (!actor.id || actor.role !== "admin") return errorResponse(res, 401, "UNAUTHORIZED", "Only admins can view placement analytics");

    const statusQuery = { status: { $regex: /^(accepted|approved|hired)$/i } };
    const totalHired = await JobApplication.countDocuments(statusQuery);
    const allAcceptedApps = await JobApplication.find(statusQuery).lean();
    
    const recentApps = [...allAcceptedApps].sort((a, b) => {
      return b._id.toString().localeCompare(a._id.toString());
    }).slice(0, 10);
      
    const jobIds = [...new Set(allAcceptedApps.map((a) => a.jobId?.toString()).filter(Boolean))];
    const applicantIds = [...new Set(recentApps.map((a) => a.applicantId?.toString()).filter(Boolean))];

    const jobs = await Job.find({ _id: { $in: jobIds } }).lean();
    const users = await User.find({ _id: { $in: applicantIds } }).lean();

    const jobsById = new Map(jobs.map((j) => [j._id.toString(), j]));
    const usersById = new Map(users.map((u) => [u._id.toString(), u]));

    const acceptedByType = {};
    allAcceptedApps.forEach(app => {
      const job = jobsById.get(app.jobId?.toString());
      if (job && job.type) {
        acceptedByType[job.type] = (acceptedByType[job.type] || 0) + 1;
      }
    });
    const recentPlacements = recentApps.map((app) => {
      const job = jobsById.get(app.jobId?.toString());
      const user = usersById.get(app.applicantId?.toString());
      if (!user || !job) return null;
      return {
        id: app._id.toString(),
        jobTitle: job?.title || "Unknown Role",
        companyName: job?.company || "Unknown Company",
        alumniName: user?.name || "Unknown Alumni",
        date: app.updatedAt || app.appliedAt || new Date(),
      };
    });

    return res.status(200).json({
      success: true,
      data: {
        total: totalHired,
        recent: recentPlacements,
        acceptedByType 
      },
    });
  } catch (_error) {
    return errorResponse(res, 500, "INTERNAL_SERVER_ERROR", "Failed to fetch placements");
  }
};