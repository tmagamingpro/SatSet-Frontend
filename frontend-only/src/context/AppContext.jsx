import { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  users as seedUsers,
  orders as seedOrders,
  categories as seedCategories,
  serviceAreas as seedServiceAreas,
  demoAccounts as seedDemoAccounts,
  statusColors as seedStatusColors,
  reports as seedReports,
  chats as seedChats,
  notifications as seedNotifications,
  reviews as seedReviews,
  portfolioItems as seedPortfolioItems,
  availability as seedAvailability,
} from "../data/localData";

export const AppContext = createContext(null);

export const useApp = () => useContext(AppContext);

const ACTIVE_ORDER_STATUSES = new Set(["menunggu", "berlangsung"]);
const CLOSED_ORDER_STATUSES = new Set(["selesai", "dibatalkan", "ditolak"]);

const cloneDeep = (value) => JSON.parse(JSON.stringify(value));
const nowIso = () => new Date().toISOString();

const nextIdFrom = (items) => {
  const maxId = (items || []).reduce((max, item) => {
    const id = Number(item?.id || 0);
    return id > max ? id : max;
  }, 0);
  return maxId + 1;
};

const toRoleLabel = (role = "") => {
  if (role === "penyedia") return "Penyedia Jasa";
  if (role === "pencari") return "Pencari Jasa";
  if (role === "admin") return "Admin";
  return "Pengguna";
};

const syncProviderStats = (baseUsers, sourceOrders, sourceReviews) => {
  let changed = false;
  const nextUsers = baseUsers.map((user) => {
    if (user.role !== "penyedia") return user;
    const providerReviews = (sourceReviews || []).filter((review) => review.providerId === user.id);
    const averageRating =
      providerReviews.length > 0
        ? providerReviews.reduce((sum, review) => sum + Number(review.rating || 0), 0) / providerReviews.length
        : 0;
    const roundedRating = parseFloat(averageRating.toFixed(1));
    const totalJobs = (sourceOrders || []).filter((order) => order.providerId === user.id && order.status === "selesai")
      .length;

    if (Number(user.rating || 0) === roundedRating && Number(user.totalJobs || 0) === totalJobs) {
      return user;
    }

    changed = true;
    return {
      ...user,
      rating: roundedRating,
      totalJobs,
    };
  });
  return changed ? nextUsers : baseUsers;
};

export const AppProvider = ({ children }) => {
  const [users, setUsers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [serviceAreas, setServiceAreas] = useState([]);
  const [demoAccounts, setDemoAccounts] = useState([]);
  const [statusColors, setStatusColors] = useState({});
  const [reports, setReports] = useState([]);
  const [chats, setChats] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [portfolioItems, setPortfolioItems] = useState([]);
  const [availability, setAvailability] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [screen, setScreen] = useState("login");
  const [selectedProvider, setSelectedProvider] = useState(null);
  const [toast, setToast] = useState(null);
  const [hideNavbar, setHideNavbar] = useState(false);
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [isBackendReady, setIsBackendReady] = useState(true);
  const [backendError, setBackendError] = useState("");

  const applyBootstrapData = useCallback((data) => {
    setUsers(Array.isArray(data?.users) ? data.users : []);
    setOrders(Array.isArray(data?.orders) ? data.orders : []);
    setCategories(Array.isArray(data?.categories) ? data.categories : []);
    setServiceAreas(Array.isArray(data?.serviceAreas) ? data.serviceAreas : []);
    setDemoAccounts(Array.isArray(data?.demoAccounts) ? data.demoAccounts : []);
    setStatusColors(data?.statusColors && typeof data.statusColors === "object" ? data.statusColors : {});
    setReports(Array.isArray(data?.reports) ? data.reports : []);
    setChats(Array.isArray(data?.chats) ? data.chats : []);
    setNotifications(Array.isArray(data?.notifications) ? data.notifications : []);
    setReviews(Array.isArray(data?.reviews) ? data.reviews : []);
    setPortfolioItems(Array.isArray(data?.portfolioItems) ? data.portfolioItems : []);
    setAvailability(Array.isArray(data?.availability) ? data.availability : []);
  }, []);

  const bootstrap = useCallback(async () => {
    setIsBootstrapping(true);
    setBackendError("");

    try {
      applyBootstrapData({
        users: cloneDeep(seedUsers),
        orders: cloneDeep(seedOrders),
        categories: cloneDeep(seedCategories),
        serviceAreas: cloneDeep(seedServiceAreas),
        demoAccounts: cloneDeep(seedDemoAccounts),
        statusColors: cloneDeep(seedStatusColors),
        reports: cloneDeep(seedReports),
        chats: cloneDeep(seedChats),
        notifications: cloneDeep(seedNotifications),
        reviews: cloneDeep(seedReviews),
        portfolioItems: cloneDeep(seedPortfolioItems),
        availability: cloneDeep(seedAvailability),
      });
      setIsBackendReady(true);
    } finally {
      setIsBootstrapping(false);
    }
  }, [applyBootstrapData]);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    setUsers((prev) => syncProviderStats(prev, orders, reviews));
  }, [orders, reviews]);

  useEffect(() => {
    if (!currentUser) return;
    const latestUser = users.find((user) => user.id === currentUser.id);
    if (latestUser && latestUser !== currentUser) {
      setCurrentUser(latestUser);
    }
  }, [users, currentUser]);

  useEffect(() => {
    if (!selectedProvider) return;
    const latestProvider = users.find((user) => user.id === selectedProvider.id);
    if (latestProvider && latestProvider !== selectedProvider) {
      setSelectedProvider(latestProvider);
    }
  }, [users, selectedProvider]);

  const login = async ({ email, password }) => {
    const normalizedEmail = (email || "").trim().toLowerCase();
    const normalizedPassword = String(password || "");
    const user = users.find(
      (item) =>
        String(item?.email || "").trim().toLowerCase() === normalizedEmail &&
        String(item?.password || "") === normalizedPassword,
    );
    if (!user) throw new Error("Email atau password salah.");
    if (user.role === "penyedia" && !user.isVerified) {
      throw new Error("Akun belum diverifikasi oleh admin.");
    }
    setCurrentUser(user);
    setScreen("home");
    setHideNavbar(false);
    return user;
  };

  const logout = () => {
    setCurrentUser(null);
    setScreen("login");
    setHideNavbar(false);
  };

  const showToast = (message, type = "success") => setToast({ message, type });

  const addNotification = async (userId, message, type = "info") => {
    if (!userId || !message) return null;
    const notification = {
      id: nextIdFrom(notifications),
      userId: Number(userId),
      message,
      type: type || "info",
      read: false,
      createdAt: nowIso(),
    };
    setNotifications((prev) => [notification, ...prev]);
    return notification;
  };

  const markNotificationsAsRead = async (userId) => {
    const target = Number(userId);
    setNotifications((prev) => prev.map((item) => (item.userId === target ? { ...item, read: true } : item)));
  };

  const addUser = async (data) => {
    const payload = data || {};
    const emailExists = users.some(
      (user) => String(user.email || "").trim().toLowerCase() === String(payload.email || "").trim().toLowerCase(),
    );
    if (emailExists) return false;

    const isProvider = payload.role === "penyedia";
    const createdUser = {
      id: nextIdFrom(users),
      ...payload,
      avatar: String(payload.name || "US").slice(0, 2).toUpperCase(),
      isVerified: payload.role === "pencari",
      isActive: isProvider,
      officeLocation: isProvider ? payload.officeLocation || "" : "",
      experience: isProvider ? payload.experience || "" : "",
      lat: isProvider ? payload.lat ?? null : null,
      lng: isProvider ? payload.lng ?? null : null,
      skills: [],
      rating: 0,
      totalJobs: 0,
      createdAt: nowIso(),
    };
    setUsers((prev) => [...prev, createdUser]);
    return true;
  };

  const updateUser = async (id, data) => {
    const targetId = Number(id);
    let updatedUser = null;
    setUsers((prev) =>
      prev.map((user) => {
        if (user.id !== targetId) return user;
        updatedUser = { ...user, ...(data || {}) };
        return updatedUser;
      }),
    );
    if (currentUser?.id === targetId && updatedUser) setCurrentUser(updatedUser);
  };

  const deleteUser = async (id) => {
    const targetId = Number(id);
    setUsers((prev) => prev.filter((user) => user.id !== targetId));
    setOrders((prev) => prev.filter((order) => order.customerId !== targetId && order.providerId !== targetId));
    setNotifications((prev) => prev.filter((item) => item.userId !== targetId));
    setChats((prev) => prev.filter((chat) => chat.senderId !== targetId && chat.receiverId !== targetId));
    if (currentUser?.id === targetId) logout();
  };

  const addOrder = async (data) => {
    const payload = data || {};
    const createdOrder = {
      id: nextIdFrom(orders),
      ...payload,
      status: "menunggu",
      createdAt: nowIso(),
      price: Number(payload.price || 0),
      paymentMethod: payload.paymentMethod || "langsung",
      paymentStatus: payload.paymentStatus || "belum_dibayar",
      paymentRecordedAt: payload.paymentRecordedAt || null,
    };
    setOrders((prev) => [...prev, createdOrder]);
    addNotification(createdOrder.providerId, "Ada permintaan jasa baru!", "new_request");
  };

  const updateOrder = async (id, data) => {
    const orderId = Number(id);
    const patch = data || {};
    let previous = null;
    let updated = null;

    setOrders((prev) =>
      prev.map((order) => {
        if (order.id !== orderId) return order;
        previous = order;
        updated = { ...order, ...patch };
        if (updated.status === "selesai" && previous.status !== "selesai" && !patch.paymentStatus) {
          if (patch.completedBy === "provider") {
            updated.paymentStatus = "menunggu_konfirmasi";
          } else if (patch.completedBy === "customer") {
            updated.paymentStatus = "dibayar_langsung";
            updated.paymentRecordedAt = patch.paymentRecordedAt || nowIso();
          }
        }
        return updated;
      }),
    );
    if (!previous || !updated) return;

    const isNowCompleted = updated.status === "selesai" && previous.status !== "selesai";
    if (isNowCompleted && patch.completedBy === "provider") {
      addNotification(
        previous.customerId,
        `Pekerjaan "${previous.service}" dinyatakan selesai oleh penyedia jasa.`,
        "job_completed",
      );
    } else if (isNowCompleted && patch.completedBy === "customer") {
      addNotification(
        previous.providerId,
        `Pekerjaan "${previous.service}" telah dikonfirmasi selesai oleh pencari jasa.`,
        "job_completed",
      );
    }

    const isRejectedByProvider =
      (updated.status === "ditolak" || updated.status === "dibatalkan") &&
      previous.status !== updated.status &&
      patch.cancelledBy === "provider";
    if (isRejectedByProvider) {
      const reasonText = patch.cancellationReason ? ` Alasan: ${patch.cancellationReason}` : "";
      addNotification(
        previous.customerId,
        `Pesanan "${previous.service}" dibatalkan oleh penyedia jasa.${reasonText}`,
        "job_cancelled",
      );
    }

    const isCancelledByCustomer =
      updated.status === "dibatalkan" &&
      previous.status !== "dibatalkan" &&
      patch.cancelledBy === "customer";
    if (isCancelledByCustomer) {
      const reasonText = patch.cancellationReason ? ` Alasan: ${patch.cancellationReason}` : "";
      addNotification(
        previous.providerId,
        `Pesanan "${previous.service}" dibatalkan oleh pencari jasa.${reasonText}`,
        "job_cancelled",
      );
    }

    if (CLOSED_ORDER_STATUSES.has(updated.status)) {
      setChats((prev) => prev.filter((chat) => chat.orderId !== updated.id));
    }
  };

  const addChat = async (data) => {
    const payload = data || {};
    const senderId = Number(payload.senderId);
    const receiverId = Number(payload.receiverId);
    const message = String(payload.message || "").trim();
    if (!senderId || !receiverId || !message) return false;

    const sender = users.find((user) => user.id === senderId);
    const receiver = users.find((user) => user.id === receiverId);
    if (!sender || !receiver) {
      showToast("Pengguna chat tidak ditemukan.", "error");
      return false;
    }

    const activeOrder =
      orders.find((order) => order.id === Number(payload.orderId) && ACTIVE_ORDER_STATUSES.has(order.status)) ||
      orders.find(
        (order) =>
          ACTIVE_ORDER_STATUSES.has(order.status) &&
          ((order.customerId === senderId && order.providerId === receiverId) ||
            (order.customerId === receiverId && order.providerId === senderId)),
      );
    if (!activeOrder) {
      showToast(
        "Chat hanya tersedia saat ada transaksi aktif (menunggu/berlangsung). Setelah transaksi selesai, chat akan direset.",
        "error",
      );
      return false;
    }

    const chat = {
      id: nextIdFrom(chats),
      orderId: activeOrder.id,
      senderId,
      receiverId,
      message,
      createdAt: nowIso(),
    };
    setChats((prev) => [...prev, chat]);
    return true;
  };

  const addReport = async (payload) => {
    const data = payload || {};
    const reporter = users.find((user) => user.id === Number(data.fromUserId));
    if (!reporter) {
      showToast("Pelapor tidak ditemukan.", "error");
      return false;
    }

    const report = {
      id: nextIdFrom(reports),
      fromUserId: reporter.id,
      from: reporter.name,
      type: data.type || toRoleLabel(reporter.role),
      desc: data.desc,
      date: nowIso().slice(0, 10),
      status: "pending",
      adminNote: "",
      orderId: data.orderId ? Number(data.orderId) : undefined,
    };
    setReports((prev) => [report, ...prev]);
    return true;
  };

  const addPortfolioItem = async (payload) => {
    const data = payload || {};
    const providerId = Number(data.providerId);
    if (!providerId || !data.title || !data.description) {
      showToast("providerId, title, dan description wajib diisi.", "error");
      return null;
    }
    const provider = users.find((user) => user.id === providerId && user.role === "penyedia");
    if (!provider) {
      showToast("Penyedia jasa tidak ditemukan.", "error");
      return null;
    }

    const portfolioItem = {
      id: nextIdFrom(portfolioItems),
      providerId,
      title: data.title,
      description: data.description,
      image: data.image || "https://via.placeholder.com/200",
      beforeAfter: Boolean(data.beforeAfter),
      createdAt: nowIso(),
    };
    setPortfolioItems((prev) => [portfolioItem, ...prev]);
    return portfolioItem;
  };

  const updateReport = async (id, payload) => {
    const reportId = Number(id);
    const data = payload || {};
    let exists = false;
    setReports((prev) =>
      prev.map((report) => {
        if (report.id !== reportId) return report;
        exists = true;
        return {
          ...report,
          status: data.status || report.status,
          adminNote: data.adminNote ?? report.adminNote,
          resolvedAt: data.status === "selesai" ? nowIso() : report.resolvedAt,
        };
      }),
    );
    return exists;
  };

  const addReview = async (payload) => {
    const data = payload || {};
    const providerId = Number(data.providerId);
    const customerId = Number(data.customerId);
    const orderId = Number(data.orderId);
    const parsedRating = Number(data.rating);
    const rating = Number.isFinite(parsedRating) ? Math.min(5, Math.max(1, parsedRating)) : 5;
    const comment = String(data.comment || "").trim();

    const provider = users.find((user) => user.id === providerId);
    const customer = users.find((user) => user.id === customerId);
    const order = orders.find((o) => o.id === orderId && o.providerId === providerId && o.customerId === customerId);

    if (!provider || !customer || !order) {
      showToast("Data tidak valid untuk membuat review.", "error");
      return false;
    }

    if (order.status !== "selesai") {
      showToast("Review hanya bisa diberikan untuk pesanan yang sudah selesai.", "error");
      return false;
    }

    const existingReview = reviews.find(
      (item) => item.orderId === orderId && item.providerId === providerId && item.customerId === customerId,
    );
    const review = {
      id: existingReview?.id ?? nextIdFrom(reviews),
      orderId,
      providerId,
      customerId,
      rating,
      comment,
      createdAt: nowIso(),
    };

    const nextReviews = existingReview
      ? reviews.map((item) => (item.id === existingReview.id ? review : item))
      : [...reviews, review];
    setReviews(nextReviews);

    const providerReviews = nextReviews.filter((r) => r.providerId === providerId);
    const newAverageRating =
      providerReviews.length > 0
        ? providerReviews.reduce((sum, r) => sum + r.rating, 0) / providerReviews.length
        : provider.rating || 0;
    const roundedRating = parseFloat(newAverageRating.toFixed(1));

    setUsers((prev) =>
      prev.map((user) => {
        if (user.id !== providerId) return user;
        return {
          ...user,
          rating: roundedRating,
        };
      }),
    );

    if (currentUser?.id === providerId) {
      setCurrentUser((prev) => ({
        ...prev,
        rating: roundedRating,
      }));
    }
    if (selectedProvider?.id === providerId) {
      setSelectedProvider((prev) => (prev ? { ...prev, rating: roundedRating } : prev));
    }

    addNotification(
      providerId,
      existingReview
        ? `${customer.name} memperbarui review menjadi ${rating} bintang.`
        : `Anda mendapatkan review ${rating} bintang dari ${customer.name}.`,
      "new_review",
    );

    return true;
  };

  const ctx = {
    users,
    orders,
    categories,
    serviceAreas,
    demoAccounts,
    statusColors,
    reports,
    chats,
    notifications,
    reviews,
    portfolioItems,
    availability,
    currentUser,
    screen,
    setScreen,
    selectedProvider,
    setSelectedProvider,
    hideNavbar,
    setHideNavbar,
    toast,
    setToast,
    isBootstrapping,
    isBackendReady,
    backendError,
    retryBootstrap: bootstrap,
    login,
    logout,
    showToast,
    addNotification,
    markNotificationsAsRead,
    addUser,
    updateUser,
    deleteUser,
    addOrder,
    updateOrder,
    addChat,
    addReport,
    addPortfolioItem,
    updateReport,
    addReview,
  };

  return <AppContext.Provider value={ctx}>{children}</AppContext.Provider>;
};
