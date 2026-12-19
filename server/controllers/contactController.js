import mongoose from "mongoose";
import Contact from "../models/Contact.js";
import User from "../models/User.js";
import createAndSendNotification from "../utils/notificationHelper.js";

// SEND CONTACT REQUEST
export const sendContactRequest = async (req, res, next) => {
  try {
    const { userId } = req.body;
    const currentUserId = req.user._id;

    if (!mongoose.isValidObjectId(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    if (currentUserId.toString() === userId) {
      return res.status(400).json({
        success: false,
        message: "You cannot add yourself",
      });
    }

    const recipient = await User.findOne({
      _id: userId,
      status: "active",
    });

    if (!recipient) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Check accepted relationship in either direction
    const alreadyConnected = await Contact.findOne({
      status: "accepted",
      $or: [
        { requester: currentUserId, recipient: userId },
        { requester: userId, recipient: currentUserId },
      ],
    });

    if (alreadyConnected) {
      return res.status(409).json({
        success: false,
        message: "This user is already your contact",
      });
    }

    const existingRequest = await Contact.findOne({
      requester: currentUserId,
      recipient: userId,
    });

    if (existingRequest?.status === "pending") {
      return res.status(409).json({
        success: false,
        message: "Contact request already sent",
      });
    }

    const io = req.app.get("io");

    // Automatically accept reverse pending request
    const reverseRequest = await Contact.findOne({
      requester: userId,
      recipient: currentUserId,
      status: "pending",
    });

    if (reverseRequest) {
      reverseRequest.status = "accepted";
      reverseRequest.respondedAt = new Date();
      await reverseRequest.save();

      await createAndSendNotification({
        io,
        recipient: reverseRequest.requester,
        sender: currentUserId,
        type: "contact_accepted",
        title: "Contact Request Accepted",
        message: `${req.user.name} accepted your contact request.`,
        relatedUser: currentUserId,
        link: "/contacts",
      });

      io?.to(String(reverseRequest.requester)).emit("contact:request-accepted", {
        requestId: reverseRequest._id.toString(),
        userId: currentUserId.toString(),
      });
      io?.to(String(currentUserId)).emit("contact:request-accepted", {
        requestId: reverseRequest._id.toString(),
        userId: String(reverseRequest.requester),
      });

      return res.status(200).json({
        success: true,
        message: "Contact request accepted automatically",
        contact: reverseRequest,
      });
    }

    let contact;

    if (existingRequest) {
      existingRequest.status = "pending";
      existingRequest.respondedAt = null;
      contact = await existingRequest.save();
    } else {
      contact = await Contact.create({
        requester: currentUserId,
        recipient: userId,
      });
    }

    // Notify recipient about new request
    await createAndSendNotification({
      io,
      recipient: recipient._id,
      sender: currentUserId,
      type: "contact_request",
      title: "New Contact Request",
      message: `${req.user.name} sent you a contact request.`,
      relatedUser: currentUserId,
      link: "/contacts?tab=received",
    });

    io?.to(String(recipient._id)).emit("contact:request-received", {
      requestId: contact._id.toString(),
      user: {
        _id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        avatar: req.user.avatar,
      },
      createdAt: contact.createdAt,
    });

    return res.status(201).json({
      success: true,
      message: "Contact request sent successfully",
      contact,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A contact request already exists",
      });
    }

    next(error);
  }
};

// GET MY ACCEPTED CONTACTS
export const getMyContacts = async (req, res, next) => {
  try {
    const userId = req.user._id;

    const contacts = await Contact.find({
      status: "accepted",
      $or: [{ requester: userId }, { recipient: userId }],
    })
      .populate("requester", "name email avatar lastSeen status")
      .populate("recipient", "name email avatar lastSeen status")
      .sort({ updatedAt: -1 });

    const users = contacts
      .map((contact) => {
        const otherUser =
          contact.requester?._id?.toString() === userId.toString()
            ? contact.recipient
            : contact.requester;

        if (!otherUser) return null;

        return {
          contactId: contact._id,
          id: otherUser._id,
          name: otherUser.name,
          email: otherUser.email,
          avatar: otherUser.avatar,
          status: otherUser.status,
          lastSeen: otherUser.lastSeen,
          connectedAt: contact.respondedAt,
        };
      })
      .filter(Boolean);

    return res.status(200).json({
      success: true,
      total: users.length,
      contacts: users,
    });
  } catch (error) {
    next(error);
  }
};

// GET RECEIVED AND SENT REQUESTS
export const getContactRequests = async (req, res, next) => {
  try {
    const userId = req.user._id;

    const [received, sent] = await Promise.all([
      Contact.find({
        recipient: userId,
        status: "pending",
      })
        .populate("requester", "name email avatar lastSeen")
        .sort({ createdAt: -1 }),

      Contact.find({
        requester: userId,
        status: "pending",
      })
        .populate("recipient", "name email avatar lastSeen")
        .sort({ createdAt: -1 }),
    ]);

    return res.status(200).json({
      success: true,
      received: received
        .filter((item) => item.requester)
        .map((item) => ({
          requestId: item._id,
          user: item.requester,
          createdAt: item.createdAt,
        })),
      sent: sent
        .filter((item) => item.recipient)
        .map((item) => ({
          requestId: item._id,
          user: item.recipient,
          createdAt: item.createdAt,
        })),
    });
  } catch (error) {
    next(error);
  }
};

// ACCEPT OR REJECT CONTACT REQUEST
export const respondToContactRequest = async (req, res, next) => {
  try {
    const { requestId } = req.params;
    const { action } = req.body;

    if (!mongoose.isValidObjectId(requestId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid request ID",
      });
    }

    if (!["accepted", "rejected"].includes(action)) {
      return res.status(400).json({
        success: false,
        message: "Action must be accepted or rejected",
      });
    }

    const request = await Contact.findOne({
      _id: requestId,
      recipient: req.user._id,
      status: "pending",
    });

    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Pending contact request not found",
      });
    }

    request.status = action;
    request.respondedAt = new Date();
    await request.save();

    const io = req.app.get("io");

    if (action === "accepted") {
      await createAndSendNotification({
        io,
        recipient: request.requester,
        sender: req.user._id,
        type: "contact_accepted",
        title: "Contact Request Accepted",
        message: `${req.user.name || "Someone"} accepted your contact request.`,
        relatedUser: req.user._id,
        link: "/contacts",
      });

      io?.to(String(request.requester)).emit("contact:request-accepted", {
        requestId: request._id.toString(),
        userId: req.user._id.toString(),
      });
    } else {
      io?.to(String(request.requester)).emit("contact:request-rejected", {
        requestId: request._id.toString(),
        userId: req.user._id.toString(),
      });
    }

    return res.status(200).json({
      success: true,
      message:
        action === "accepted"
          ? "Contact request accepted"
          : "Contact request rejected",
      request,
    });
  } catch (error) {
    next(error);
  }
};

// CANCEL OUTGOING CONTACT REQUEST
export const cancelContactRequest = async (req, res, next) => {
  try {
    const { requestId } = req.params;

    if (!mongoose.isValidObjectId(requestId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid request ID",
      });
    }

    const request = await Contact.findOneAndDelete({
      _id: requestId,
      requester: req.user._id,
      status: "pending",
    });

    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Pending outgoing request not found",
      });
    }

    const io = req.app.get("io");
    io?.to(String(request.recipient)).emit("contact:request-cancelled", {
      requestId: request._id.toString(),
      userId: req.user._id.toString(),
    });

    return res.status(200).json({
      success: true,
      message: "Contact request cancelled",
    });
  } catch (error) {
    next(error);
  }
};

// REMOVE CONTACT
export const removeContact = async (req, res, next) => {
  try {
    const { contactId } = req.params;

    if (!mongoose.isValidObjectId(contactId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid contact ID",
      });
    }

    const contact = await Contact.findOneAndDelete({
      _id: contactId,
      status: "accepted",
      $or: [{ requester: req.user._id }, { recipient: req.user._id }],
    });

    if (!contact) {
      return res.status(404).json({
        success: false,
        message: "Contact not found",
      });
    }

    const otherUserId =
      contact.requester.toString() === req.user._id.toString()
        ? contact.recipient.toString()
        : contact.requester.toString();

    const io = req.app.get("io");
    io?.to(otherUserId).emit("contact:removed", {
      contactId: contact._id.toString(),
      userId: req.user._id.toString(),
    });

    return res.status(200).json({
      success: true,
      message: "Contact removed successfully",
    });
  } catch (error) {
    next(error);
  }
};
