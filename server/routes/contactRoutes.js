import express from "express";

import {
  sendContactRequest,
  getMyContacts,
  getContactRequests,
  respondToContactRequest,
  cancelContactRequest,
  removeContact,
} from "../controllers/contactController.js";

import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);

// Contact list
router.get("/", getMyContacts);

// Sent and received requests
router.get("/requests", getContactRequests);

// Send request
router.post("/request", sendContactRequest);

// Accept or reject request
router.patch("/request/:requestId", respondToContactRequest);

// Cancel outgoing request
router.delete("/request/:requestId", cancelContactRequest);

// Remove contact
router.delete("/:contactId", removeContact);

export default router;
