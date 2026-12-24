import api from "./api";

const isProduction = import.meta.env.PROD;

console.log("MODE:", import.meta.env.MODE);
console.log("PROD:", import.meta.env.PROD);
console.log("API URL:", import.meta.env.VITE_API_BASE_URL);

export const authService = {
  login: async (identifier, password) => {
    const cleanIdentifier = (identifier || "").trim();
    const isDev = import.meta.env.DEV;
    if (isDev) console.time("POST /auth/login");
    try {
      const response = await api.post("/auth/login", {
        email: cleanIdentifier,
        password,
      }, {
        timeout: 120000
      });
      if (isDev) console.timeEnd("POST /auth/login");
      return response.data;
    } catch (error) {
      if (isDev) console.timeEnd("POST /auth/login");
      if (isProduction) {
        throw error;
      }
      throw error;
    }
  },

  getMe: async () => {
    const isDev = import.meta.env.DEV;
    if (isDev) console.time("GET /auth/me");
    try {
      const response = await api.get("/auth/me");
      if (isDev) console.timeEnd("GET /auth/me");
      return response.data;
    } catch (error) {
      if (isDev) console.timeEnd("GET /auth/me");
      throw error;
    }
  },
  
  logout: async () => {
    try {
      const response = await api.post("/auth/logout");
      return response.data;
    } catch (error) {
      return { success: true, message: "Logged out locally" };
    }
  },

  forgotPassword: async (emailOrRegisterNo) => {
    const response = await api.post("/auth/forgot-password", { email_or_register_no: emailOrRegisterNo });
    return response.data;
  },

  verifyResetOtp: async (emailOrRegisterNo, otp) => {
    const response = await api.post("/auth/verify-reset-otp", { email_or_register_no: emailOrRegisterNo, otp });
    return response.data;
  },

  resetPassword: async (resetToken, newPassword) => {
    const response = await api.post("/auth/reset-password", {
      reset_token: resetToken,
      new_password: newPassword
    });
    return response.data;
  },

  changePassword: async (currentPassword, newPassword, confirmPassword) => {
    const response = await api.post("/auth/change-password", {
      current_password: currentPassword,
      new_password: newPassword,
      confirm_password: confirmPassword
    });
    return response.data;
  }
};
