import mongoose from "mongoose";
import Survey from "../models/Survey.js";
import SurveyResponse from "../models/SurveyResponse.js";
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

const surveyStatusValues = ["active", "closed"];
const questionTypeValues = [
  "radio",
  "checkbox",
  "textarea",
  "select",
  "date",
];

const isOptionQuestionType = (type) =>
  ["radio", "checkbox", "select"].includes(String(type).toLowerCase());

const normalizeQuestions = (value) => {
  if (!Array.isArray(value)) {
    return { error: "questions must be an array" };
  }

  const out = [];
  const seenIds = new Set();

  for (const raw of value) {
    const questionId = trimText(raw?.questionId ?? raw?.id);
    const text = trimText(raw?.text);
    let type = trimText(raw?.type).toLowerCase();

    if (!questionId) {
      return { error: "Each question must include id" };
    }
    if (seenIds.has(questionId)) {
      return { error: `Duplicate question id: ${questionId}` };
    }
    seenIds.add(questionId);

    if (!text) {
      return { error: `Question ${questionId} text is required` };
    }

    if (!type || !questionTypeValues.includes(type)) {
      return {
        error: `Question ${questionId} type is invalid (allowed: ${questionTypeValues.join(
          ", "
        )})`,
      };
    }

    const isRequired = raw?.required === true;

    const question = {
      questionId,
      text,
      type,
      options: [],
      required: isRequired,
    };

    if (isOptionQuestionType(type)) {
      if (!Array.isArray(raw?.options)) {
        return { error: `Question ${questionId} options must be an array` };
      }

      const normalized = [];
      const seenOptions = new Set();
      for (const opt of raw.options) {
        const t = trimText(opt);
        if (!t) continue;
        const key = t.toLowerCase();
        if (seenOptions.has(key)) continue;
        seenOptions.add(key);
        normalized.push(t);
      }

      if (normalized.length === 0) {
        return { error: `Question ${questionId} must include at least one option` };
      }

      question.options = normalized;
    }

    out.push(question);
  }

  if (out.length === 0) {
    return { error: "Survey must include at least one question" };
  }

  return out;
};

const effectiveSurveyStatus = (survey) => {
  const status = trimText(survey?.status).toLowerCase() || "active";
  if (status === "closed") return "closed";

  const deadlineEnd = getUtcEndOfDay(survey?.deadline);
  if (deadlineEnd && Date.now() > deadlineEnd.getTime()) return "closed";

  return "active";
};

const toQuestionDTO = (question) => {
  const options = Array.isArray(question?.options) ? question.options : [];
  const type = question?.type || null;

  return {
    id: question?.questionId || null,
    text: question?.text || null,
    type,
    required: question?.required === true,
    ...(isOptionQuestionType(type) && options.length > 0 ? { options } : {}),
  };
};

const toSurveyDTO = (survey, { createdByUser } = {}) => {
  const creator = createdByUser ?? survey?.createdByUserId ?? null;
  const createdByUserId =
    creator?._id?.toString?.() || creator?.toString?.() || null;
  const createdByName = creator?.name || null;

  const questions = Array.isArray(survey?.questions) ? survey.questions : [];

  return {
    id: survey?._id?.toString?.() || null,
    title: survey?.title || null,
    description: survey?.description || null,
    deadline: toDateOnlyString(survey?.deadline),
    deadlineAt: survey?.deadline ? toDate(survey.deadline)?.toISOString?.() || null : null,
    status: effectiveSurveyStatus(survey),
    responses: typeof survey?.responses === "number" ? survey.responses : 0,
    questions: questions.map(toQuestionDTO),
    createdByUserId,
    createdByName,
    createdBy: createdByName,
    createdAt: survey?.createdAt ?? null,
    updatedAt: survey?.updatedAt ?? null,
  };
};

const toSurveyResponseDTO = (response, { user } = {}) => {
  const safeAnswers = Array.isArray(response?.answers) ? response.answers : [];

  return {
    id: response?._id?.toString?.() || null,
    surveyId: response?.surveyId?.toString?.() || null,
    userId: response?.userId?.toString?.() || null,
    submittedAt: response?.submittedAt ?? null,
    answers: safeAnswers.map((a) => ({
      questionId: a?.questionId || null,
      value: a?.value,
    })),
    ...(user
      ? {
          user: {
            id: user?._id?.toString?.() || null,
            name: user?.name || null,
            email: user?.email || null,
            role: user?.role || null,
          },
        }
      : {}),
  };
};

const normalizeAnswersPayload = (body) => {
  const safeBody = body && typeof body === "object" ? body : {};
  const raw = safeBody.answers;

  if (Array.isArray(raw)) return raw;

  // Allow object map: { "q1": "foo", "q2": ["a","b"] }
  if (raw && typeof raw === "object") {
    return Object.entries(raw).map(([questionId, value]) => ({
      questionId,
      value,
    }));
  }

  return null;
};

const normalizeAnswerValue = (value, question) => {
  const type = trimText(question?.type).toLowerCase();

  if (type === "textarea") {
    const t = trimText(value);
    if (!t) return { skip: true };
    return { value: t };
  }

  if (type === "radio" || type === "select") {
    const t = trimText(value);
    if (!t) return { skip: true };

    const options = Array.isArray(question?.options) ? question.options : [];
    if (options.length > 0 && !options.includes(t)) {
      return { error: "Answer must be one of the provided options" };
    }
    return { value: t };
  }

  if (type === "checkbox") {
    let items;
    if (Array.isArray(value)) {
      items = value;
    } else if (typeof value === "string") {
      items = [value];
    } else if (value === null || value === undefined || value === "") {
      items = [];
    } else {
      return { error: "Checkbox answer must be an array of strings" };
    }

    const normalized = [];
    const seen = new Set();
    for (const raw of items) {
      const t = trimText(raw);
      if (!t) continue;
      const key = t.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      normalized.push(t);
    }

    if (normalized.length === 0) return { skip: true };

    const options = Array.isArray(question?.options) ? question.options : [];
    if (options.length > 0) {
      const optionSet = new Set(options);
      for (const item of normalized) {
        if (!optionSet.has(item)) {
          return { error: "One or more selected options are invalid" };
        }
      }
    }

    return { value: normalized };
  }

  if (type === "date") {
    if (value instanceof Date && !Number.isNaN(value.getTime())) {
      return { value: value.toISOString().split("T")[0] };
    }

    const t = trimText(value);
    if (!t) return { skip: true };
    const date = toDate(t);
    if (!date) return { error: "Date answer is invalid" };
    return { value: date.toISOString().split("T")[0] };
  }

  return { error: "Unsupported question type" };
};

const normalizeResponseAnswers = (rawAnswers, survey) => {
  if (!Array.isArray(rawAnswers)) {
    return { error: "answers must be an array or an object map" };
  }

  const questions = Array.isArray(survey?.questions) ? survey.questions : [];
  const questionById = new Map();
  for (const q of questions) {
    const id = trimText(q?.questionId ?? q?.id);
    if (!id) continue;
    questionById.set(id, q);
  }

  const out = [];
  const seen = new Set();

  for (const raw of rawAnswers) {
    const questionId = trimText(raw?.questionId ?? raw?.id);
    if (!questionId) {
      return { error: "Each answer must include questionId" };
    }
    if (seen.has(questionId)) {
      return { error: `Duplicate answer for questionId: ${questionId}` };
    }
    seen.add(questionId);

    const question = questionById.get(questionId);
    if (!question) {
      return { error: `Unknown questionId: ${questionId}` };
    }

    const normalized = normalizeAnswerValue(raw?.value, question);
    if (normalized?.error) return { error: normalized.error };
    if (normalized?.skip) continue;

    out.push({
      questionId,
      value: normalized.value,
    });
  }

  // Enforce required questions
  const answeredIds = new Set(out.map((a) => a.questionId));
  for (const q of questions) {
    const qId = trimText(q?.questionId ?? q?.id);
    if (q?.required === true && !answeredIds.has(qId)) {
      return { error: `Question "${trimText(q?.text)}" is required` };
    }
  }

  if (out.length === 0) {
    return { error: "Survey response must include at least one answer" };
  }

  return out;
};

// Endpoints

export const listSurveys = async (req, res) => {
  try {
    const limit = parseIntParam(req.query?.limit, {
      defaultValue: 100,
      min: 1,
      max: 500,
    });

    const status = trimText(req.query?.status).toLowerCase();
    const query = {};
    if (status && surveyStatusValues.includes(status)) {
      query.status = status;
    }

    const surveys = await Survey.find(query)
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate({ path: "createdByUserId", select: "name" })
      .lean();

    return res.status(200).json({
      success: true,
      data: surveys.map((s) => toSurveyDTO(s)),
    });
  } catch (_error) {
    return errorResponse(
      res,
      500,
      "INTERNAL_SERVER_ERROR",
      "Failed to list surveys"
    );
  }
};

export const createSurvey = async (req, res) => {
  try {
    const userId = req.user?._id;
    const userName = trimText(req.user?.name);

    const body = req.body && typeof req.body === "object" ? req.body : {};
    const title = trimText(body.title);
    const description = trimText(body.description);
    const deadline = toDate(body.deadline);
    const status = trimText(body.status).toLowerCase() || "active";

    if (!title) {
      return errorResponse(res, 400, "VALIDATION_ERROR", "title is required");
    }

    if (!description) {
      return errorResponse(
        res,
        400,
        "VALIDATION_ERROR",
        "description is required"
      );
    }

    // Default to 1 year from now if not provided — the frontend form has no deadline field
    const resolvedDeadline = deadline || new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);

    if (!surveyStatusValues.includes(status)) {
      return errorResponse(res, 400, "VALIDATION_ERROR", "status is invalid");
    }

    const normalizedQuestions = normalizeQuestions(body.questions);
    if (normalizedQuestions && normalizedQuestions.error) {
      return errorResponse(
        res,
        400,
        "VALIDATION_ERROR",
        normalizedQuestions.error
      );
    }

    const survey = await Survey.create({
      title,
      description,
      deadline: resolvedDeadline,
      status,
      responses: 0,
      questions: Array.isArray(normalizedQuestions) ? normalizedQuestions : [],
      createdByUserId: userId,
    });

    return res.status(201).json({
      success: true,
      data: toSurveyDTO(survey, {
        createdByUser: { _id: userId, name: userName || null },
      }),
    });
  } catch (error) {
    if (error?.name === "ValidationError") {
      return errorResponse(res, 400, "VALIDATION_ERROR", "Invalid survey data");
    }

    return errorResponse(
      res,
      500,
      "INTERNAL_SERVER_ERROR",
      "Failed to create survey"
    );
  }
};

export const updateSurvey = async (req, res) => {
  try {
    const { surveyId } = req.params;
    if (!isValidObjectId(surveyId)) {
      return errorResponse(res, 400, "INVALID_SURVEY_ID", "surveyId is invalid");
    }

    const survey = await Survey.findById(surveyId);
    if (!survey) {
      return errorResponse(res, 404, "NOT_FOUND", "Survey not found");
    }

    const body = req.body && typeof req.body === "object" ? req.body : {};
    const has = (key) => Object.hasOwn(body, key);

    const updates = {};

    if (has("title")) {
      const title = trimText(body.title);
      if (!title) {
        return errorResponse(res, 400, "VALIDATION_ERROR", "title cannot be empty");
      }
      updates.title = title;
    }

    if (has("description")) {
      const description = trimText(body.description);
      if (!description) {
        return errorResponse(
          res,
          400,
          "VALIDATION_ERROR",
          "description cannot be empty"
        );
      }
      updates.description = description;
    }

    if (has("deadline")) {
      const deadline = toDate(body.deadline);
      if (!deadline) {
        return errorResponse(res, 400, "VALIDATION_ERROR", "deadline is invalid");
      }
      updates.deadline = deadline;
    }

    if (has("status")) {
      const status = trimText(body.status).toLowerCase();
      if (!status) {
        return errorResponse(res, 400, "VALIDATION_ERROR", "status cannot be empty");
      }
      if (!surveyStatusValues.includes(status)) {
        return errorResponse(res, 400, "VALIDATION_ERROR", "status is invalid");
      }
      updates.status = status;
    }

    if (has("questions")) {
      if ((survey.responses || 0) > 0) {
        return errorResponse(
          res,
          409,
          "SURVEY_HAS_RESPONSES",
          "Survey questions cannot be changed after receiving responses"
        );
      }

      const normalizedQuestions = normalizeQuestions(body.questions);
      if (normalizedQuestions && normalizedQuestions.error) {
        return errorResponse(
          res,
          400,
          "VALIDATION_ERROR",
          normalizedQuestions.error
        );
      }

      updates.questions = Array.isArray(normalizedQuestions) ? normalizedQuestions : [];
    }

    if (Object.keys(updates).length === 0) {
      return errorResponse(res, 400, "VALIDATION_ERROR", "No valid fields to update");
    }

    Object.assign(survey, updates);
    await survey.save();

    await survey.populate({ path: "createdByUserId", select: "name" });

    return res.status(200).json({
      success: true,
      data: toSurveyDTO(survey.toObject()),
    });
  } catch (error) {
    if (error?.name === "ValidationError") {
      return errorResponse(res, 400, "VALIDATION_ERROR", "Invalid survey data");
    }

    return errorResponse(
      res,
      500,
      "INTERNAL_SERVER_ERROR",
      "Failed to update survey"
    );
  }
};

export const deleteSurvey = async (req, res) => {
  try {
    const { surveyId } = req.params;
    if (!isValidObjectId(surveyId)) {
      return errorResponse(res, 400, "INVALID_SURVEY_ID", "surveyId is invalid");
    }

    const deleted = await Survey.deleteOne({ _id: surveyId });
    if (!deleted?.deletedCount) {
      return errorResponse(res, 404, "NOT_FOUND", "Survey not found");
    }
    await SurveyResponse.deleteMany({ surveyId });

    return res.status(200).json({
      success: true,
      data: {
        id: surveyId,
        deleted: true,
      },
    });
  } catch (_error) {
    return errorResponse(
      res,
      500,
      "INTERNAL_SERVER_ERROR",
      "Failed to delete survey"
    );
  }
};

export const submitSurveyResponse = async (req, res) => {
  try {
    const userId = req.user?._id;

    if (!userId) {
      return errorResponse(res, 401, "UNAUTHORIZED", "Authentication required");
    }

    const { surveyId } = req.params;
    if (!isValidObjectId(surveyId)) {
      return errorResponse(res, 400, "INVALID_SURVEY_ID", "surveyId is invalid");
    }

    const survey = await Survey.findById(surveyId).lean();
    if (!survey) {
      return errorResponse(res, 404, "NOT_FOUND", "Survey not found");
    }

    const storedStatus = trimText(survey.status).toLowerCase() || "active";
    if (storedStatus === "closed") {
      return errorResponse(res, 409, "SURVEY_CLOSED", "This survey is closed");
    }

    const deadlineEnd = getUtcEndOfDay(survey.deadline);
    if (deadlineEnd && Date.now() > deadlineEnd.getTime()) {
      return errorResponse(
        res,
        409,
        "DEADLINE_PASSED",
        "The survey deadline has passed"
      );
    }

    // Enforce one response per user even if MongoDB indexes are not created (common in prod).
    const alreadySubmitted = await SurveyResponse.exists({ surveyId, userId });
    if (alreadySubmitted) {
      return errorResponse(
        res,
        409,
        "ALREADY_SUBMITTED",
        "You have already submitted this survey"
      );
    }

    const rawAnswers = normalizeAnswersPayload(req.body);
    if (!rawAnswers) {
      return errorResponse(
        res,
        400,
        "VALIDATION_ERROR",
        "answers is required"
      );
    }

    const normalizedAnswers = normalizeResponseAnswers(rawAnswers, survey);
    if (normalizedAnswers && normalizedAnswers.error) {
      return errorResponse(
        res,
        400,
        "VALIDATION_ERROR",
        normalizedAnswers.error
      );
    }

    let response;
    try {
      response = await SurveyResponse.create({
        surveyId,
        userId,
        answers: Array.isArray(normalizedAnswers) ? normalizedAnswers : [],
        submittedAt: new Date(),
      });
    } catch (error) {
      if (error?.code === 11000) {
        return errorResponse(
          res,
          409,
          "ALREADY_SUBMITTED",
          "You have already submitted this survey"
        );
      }
      if (error?.name === "ValidationError") {
        return errorResponse(
          res,
          400,
          "VALIDATION_ERROR",
          "Invalid survey response data"
        );
      }
      throw error;
    }

    const updatedSurvey = await Survey.findByIdAndUpdate(
      surveyId,
      { $inc: { responses: 1 } },
      { new: true }
    )
      .populate({ path: "createdByUserId", select: "name" })
      .lean();

    return res.status(201).json({
      success: true,
      data: {
        response: toSurveyResponseDTO(response),
        survey: updatedSurvey ? toSurveyDTO(updatedSurvey) : toSurveyDTO(survey),
      },
    });
  } catch (_error) {
    return errorResponse(
      res,
      500,
      "INTERNAL_SERVER_ERROR",
      "Failed to submit survey response"
    );
  }
};

export const listMySurveySubmissions = async (req, res) => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      return errorResponse(res, 401, "UNAUTHORIZED", "Authentication required");
    }

    const surveyIds = await SurveyResponse.distinct("surveyId", { userId });
    const data = (surveyIds || [])
      .map((id) => id?.toString?.() || "")
      .filter((id) => typeof id === "string" && id.length > 0);

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (_error) {
    return errorResponse(
      res,
      500,
      "INTERNAL_SERVER_ERROR",
      "Failed to list my survey submissions"
    );
  }
};

export const listSurveyResponses = async (req, res) => {
  try {
    const { surveyId } = req.params;
    if (!isValidObjectId(surveyId)) {
      return errorResponse(res, 400, "INVALID_SURVEY_ID", "surveyId is invalid");
    }

    const exists = await Survey.exists({ _id: surveyId });
    if (!exists) {
      return errorResponse(res, 404, "NOT_FOUND", "Survey not found");
    }

    const limit = parseIntParam(req.query?.limit, {
      defaultValue: 200,
      min: 1,
      max: 1000,
    });

    const responses = await SurveyResponse.find({ surveyId })
      .sort({ submittedAt: -1 })
      .limit(limit)
      .lean();

    if (responses.length === 0) {
      return res.status(200).json({
        success: true,
        data: [],
      });
    }

    const userIds = [
      ...new Set(
        responses
          .map((r) => r.userId?.toString?.())
          .filter((id) => typeof id === "string" && id.length > 0)
      ),
    ];

    const users = await User.find({ _id: { $in: userIds } })
      .select("name email role")
      .lean();
    const userById = new Map(users.map((u) => [u._id.toString(), u]));

    const data = responses.map((r) => {
      const userId = r.userId?.toString?.() || "";
      return toSurveyResponseDTO(r, { user: userById.get(userId) });
    });

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (_error) {
    return errorResponse(
      res,
      500,
      "INTERNAL_SERVER_ERROR",
      "Failed to list survey responses"
    );
  }
};
