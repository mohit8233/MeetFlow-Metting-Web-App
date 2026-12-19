
import User from "../models/User.js";
import Meeting from "../models/Meeting.js";

// ADMIN DASHBOARD
export const getAdminDashboard = async (req, res, next) => {
  try {
    const [
      totalUsers,
      totalMeetings,
      activeMeetings,
      totalAdmins,
      suspendedUsers,
      activeUsers,
      verifiedUsers,
      scheduledMeetings,
      endedMeetings,
    ] = await Promise.all([
      User.countDocuments(),
      Meeting.countDocuments(),
      Meeting.countDocuments({ status: "active" }),
      User.countDocuments({ role: "admin" }),
      User.countDocuments({ status: "suspended" }),
      User.countDocuments({ status: "active" }),
      User.countDocuments({ isEmailVerified: true }),
      Meeting.countDocuments({ status: "scheduled" }),
      Meeting.countDocuments({ status: "ended" }),
    ]);

    res.json({
      success: true,
      stats: {
        totalUsers,
        totalMeetings,
        activeMeetings,
        totalAdmins,
        suspendedUsers,
        activeUsers,
        verifiedUsers,
        scheduledMeetings,
        endedMeetings,
      },
    });
  } catch (error) {
    next(error);
  }
};

// GET ALL USERS WITH SEARCH, FILTERS AND PAGINATION
export const getAllUsers = async (req, res, next) => {
  try {
    const page = Math.max(
      1,
      Number.parseInt(req.query.page, 10) || 1
    );

    const limit = Math.min(
      100,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 20)
    );

    const skip = (page - 1) * limit;

    const { search, status, role } = req.query;

    const filter = {};

    // Search by name or email
    if (search?.trim()) {
      const escapedSearch = search
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

      filter.$or = [
        { name: { $regex: escapedSearch, $options: "i" } },
        { email: { $regex: escapedSearch, $options: "i" } },
      ];
    }

    // Status filter
    if (["active", "suspended"].includes(status)) {
      filter.status = status;
    }

    // Role filter
    if (["user", "admin"].includes(role)) {
      filter.role = role;
    }

    const [users, totalUsers] = await Promise.all([
      User.find(filter)
        .select(
          "_id name email avatar role status isEmailVerified authProvider createdAt lastSeen"
        )
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),

      User.countDocuments(filter),
    ]);

    res.json({
      success: true,
      users,
      pagination: {
        totalUsers,
        currentPage: page,
        totalPages: Math.ceil(totalUsers / limit),
        limit,
      },
    });
  } catch (error) {
    next(error);
  }
};

// UPDATE USER STATUS
export const updateUserStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    const { id } = req.params;

    if (!["active", "suspended"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user status",
      });
    }

    if (id === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: "You cannot change your own account status",
      });
    }

    const user = await User.findByIdAndUpdate(
      id,
      { status },
      {
        returnDocument: "after",
        runValidators: true,
      }
    ).select(
      "_id name email avatar role status isEmailVerified authProvider createdAt lastSeen"
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.json({
      success: true,
      message: `User ${status === "active" ? "activated" : "suspended"} successfully`,
      user,
    });
  } catch (error) {
    next(error);
  }
};
