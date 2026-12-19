import { body, validationResult } from "express-validator";

const handleValidation = (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: errors.array(),
    });
  }

  next();
};

// CREATE / SCHEDULE MEETING VALIDATION
export const validateCreateMeeting = [
  body("title")
    .optional({ values: "null" })
    .isString()
    .withMessage("Meeting title must be a string")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Meeting title cannot be empty")
    .bail()
    .isLength({ max: 100 })
    .withMessage("Meeting title cannot exceed 100 characters"),

  body("description")
    .optional({ values: "null" })
    .isString()
    .withMessage("Description must be a string")
    .bail()
    .trim()
    .isLength({ max: 1000 })
    .withMessage("Description cannot exceed 1000 characters"),

  body("scheduledAt")
    .optional({ values: "null" })
    .isISO8601()
    .withMessage("Invalid meeting date"),

  body("duration")
    .optional({ values: "null" })
    .isInt({ min: 5, max: 480 })
    .withMessage("Duration must be between 5 and 480 minutes"),

  body("timezone")
    .optional({ values: "null" })
    .isString()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage("Invalid timezone"),

  body("invitedEmails")
    .optional()
    .isArray({ max: 50 })
    .withMessage("Invited emails must be an array"),

  body("invitedUserIds")
    .optional()
    .isArray({ max: 50 })
    .withMessage("Invited user IDs must be an array"),

  body("settings")
    .optional()
    .isObject()
    .withMessage("Meeting settings must be an object"),

  body("settings.*")
    .optional()
    .isBoolean()
    .withMessage("Meeting settings must contain boolean values"),

  handleValidation,
];

// UPDATE SCHEDULED MEETING VALIDATION
export const validateUpdateMeeting = [
  body("title")
    .optional()
    .isString()
    .trim()
    .notEmpty()
    .withMessage("Meeting title cannot be empty")
    .bail()
    .isLength({ max: 100 })
    .withMessage("Meeting title cannot exceed 100 characters"),

  body("description")
    .optional({ values: "null" })
    .isString()
    .trim()
    .isLength({ max: 1000 })
    .withMessage("Description cannot exceed 1000 characters"),

  body("scheduledAt")
    .optional()
    .isISO8601()
    .withMessage("Invalid meeting date"),

  body("duration")
    .optional()
    .isInt({ min: 5, max: 480 })
    .withMessage("Duration must be between 5 and 480 minutes"),

  body("timezone")
    .optional()
    .isString()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage("Invalid timezone"),

  body("invitedEmails")
    .optional()
    .isArray({ max: 50 })
    .withMessage("Invited emails must be an array"),

  body("invitedUserIds")
    .optional()
    .isArray({ max: 50 })
    .withMessage("Invited user IDs must be an array"),

  body("settings")
    .optional()
    .isObject()
    .withMessage("Meeting settings must be an object"),

  body("settings.*")
    .optional()
    .isBoolean()
    .withMessage("Meeting settings must contain boolean values"),

  handleValidation,
];

// JOIN MEETING VALIDATION
export const validateJoinMeeting = [
  body("meetingCode")
    .exists()
    .withMessage("Meeting code is required")
    .bail()
    .isString()
    .withMessage("Meeting code must be a string")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Meeting code is required")
    .bail()
    .isLength({ min: 6, max: 20 })
    .withMessage("Invalid meeting code"),

  handleValidation,
];
