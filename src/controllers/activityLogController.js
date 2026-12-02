
const ActivityLog = require("../models/ActivityLog");

// SHARED FILTER BUILDER
const buildActivityQuery = (req, role) => {
  const query = { role };

  const { search, action, module, status, startDate, endDate } = req.query;

  if (action && action !== "All") {
    query.action = action;
  }

  if (module && module !== "All") {
    query.module = module;
  }

  if (status && status !== "All") {
    query.status = status;
  }

  if (search && search.trim()) {
    const searchRegex = new RegExp(
      search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "i"
    );

    query.$or = [
      { userName: searchRegex },
      { userEmail: searchRegex },
      { description: searchRegex },
      { targetName: searchRegex },
      { action: searchRegex },
    ];
  }

  if (startDate || endDate) {
    query.createdAt = {};

    if (startDate) {
      query.createdAt.$gte = new Date(`${startDate}T00:00:00.000Z`);
    }

    if (endDate) {
      query.createdAt.$lte = new Date(`${endDate}T23:59:59.999Z`);
    }
  }

  return query;
};

// SHARED ACTIVITY LOG RESPONSE
const getActivityLogs = async (req, res, role) => {
  try {
    const query = buildActivityQuery(req, role);

    const page = Math.max(1, parseInt(req.query.page) || 1);

    const limit = Math.min(
      100,
      Math.max(1, parseInt(req.query.limit) || 10)
    );

    const skip = (page - 1) * limit;

    const [logs, total, successful, failed] = await Promise.all([
      ActivityLog.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),

      ActivityLog.countDocuments(query),

      ActivityLog.countDocuments({
        ...query,
        status: "Success",
      }),

      ActivityLog.countDocuments({
        ...query,
        status: "Failed",
      }),
    ]);

    res.status(200).json({
      success: true,
      data: logs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      summary: {
        total,
        successful,
        failed,
      },
    });
  } catch (error) {
    console.error("Activity logs fetch error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to fetch activity logs",
    });
  }
};

// ADMIN ACTIVITY LOGS
const getAdminActivityLogs = async (req, res) => {
  return getActivityLogs(req, res, "Admin");
};

// CUSTOMER ACTIVITY LOGS
const getCustomerActivityLogs = async (req, res) => {
  return getActivityLogs(req, res, "Customer");
};

module.exports = {
  getAdminActivityLogs,
  getCustomerActivityLogs,
};
