"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.verifyEmailHandler = verifyEmailHandler;
exports.resendVerificationHandler = resendVerificationHandler;
exports.loginHandler = loginHandler;
exports.refreshHandler = refreshHandler;
exports.logoutHandler = logoutHandler;
exports.registerHandler = registerHandler;
exports.forgotPasswordhandler = forgotPasswordhandler;
exports.resetPasswordHandler = resetPasswordHandler;
exports.meHandler = meHandler;
exports.googleAuthStartHandler = googleAuthStartHandler;
exports.googleAuthCallback = googleAuthCallback;
exports.googleExchangeHandler = googleExchangeHandler;
exports.getRefreshCookieOptions = getRefreshCookieOptions;
exports.formatUser = formatUser;
const User_models_js_1 = require("../models/User.models.js");
const auth_schema_js_1 = require("./auth.schema.js");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const crypto_1 = __importDefault(require("crypto"));
const hash_js_1 = require("../libs/hash.js");
const nodeMailer_js_1 = require("../libs/nodeMailer.js");
const token_js_1 = require("../libs/token.js");
function getJwtAccessSecret() {
    const secret = process.env.JWT_ACCESS_SECRET;
    if (!secret) {
        throw new Error("JWT_ACCESS_SECRET is not defined in environment variables");
    }
    return secret;
}
function getAppURL() {
    return (process.env.APP_URL || "http://localhost:5173").replace(/\/+$/, "");
}
function hashToken(token) {
    return crypto_1.default.createHash("sha256").update(token).digest("hex");
}
function getRefreshCookieOptions() {
    const isProd = process.env.NODE_ENV === "production" || Boolean(process.env.RENDER);
    const sameSiteEnv = process.env.COOKIE_SAME_SITE;
    // Cross-site deploys (e.g. Vercel/Netlify frontend + Render backend) require SameSite=None + Secure
    const sameSite = sameSiteEnv ?? (isProd ? "none" : "lax");
    return {
        httpOnly: true,
        secure: isProd || sameSite === "none",
        sameSite,
        path: "/",
    };
}
// Short-lived single-use OAuth exchange codes (60s TTL) so Google sign-in works
// even in browsers that block cross-site third-party cookies on /auth/refresh.
const oauthExchangeCodes = new Map();
function issueOAuthExchangeCode(userId) {
    const now = Date.now();
    for (const [key, entry] of oauthExchangeCodes.entries()) {
        if (entry.expiresAt <= now)
            oauthExchangeCodes.delete(key);
    }
    const rawCode = crypto_1.default.randomBytes(32).toString("hex");
    oauthExchangeCodes.set(hashToken(rawCode), {
        userId,
        expiresAt: now + 60 * 1000,
    });
    return rawCode;
}
function formatUser(user) {
    return {
        id: user.id,
        name: user.name,
        email: user.email,
        isEmailVerified: user.isEmailVerified,
        twoFactorEnabled: user.twoFactorEnabled,
        role: user.role,
        examSession: user.examSession ?? "May/June 2026",
        subjects: user.subjects ?? ["9709"],
        onboardingCompleted: Boolean(user.onboardingCompleted),
    };
}
function createVerifyUrl(userId) {
    const verifyToken = jsonwebtoken_1.default.sign({
        sub: userId,
        purpose: "email-verify",
    }, getJwtAccessSecret(), {
        expiresIn: "1d",
        algorithm: "HS256",
    });
    return `${getAppURL()}/auth/verify-email?token=${encodeURIComponent(verifyToken)}`;
}
async function sendVerificationEmail(email, userId) {
    const verifyUrl = createVerifyUrl(userId);
    await (0, nodeMailer_js_1.sendEmail)(email, "Verify your email", `<p>Please verify your email by clicking this link:</p>
     <p><a href="${verifyUrl}">${verifyUrl}</a></p>`);
}
async function registerHandler(req, res) {
    try {
        const result = auth_schema_js_1.registerSchema.safeParse(req.body);
        if (!result.success) {
            return res.status(400).json({
                message: "Invalid data",
                errors: result.error.flatten(),
            });
        }
        const { name, email, password } = result.data;
        const normalizedEmail = email.toLowerCase().trim();
        const existingUser = await User_models_js_1.User.findOne({ email: normalizedEmail });
        if (existingUser) {
            return res.status(400).json({
                message: "User already exists",
            });
        }
        const passwordHash = await (0, hash_js_1.hashPassword)(password);
        const newlyCreatedUser = await User_models_js_1.User.create({
            name,
            email: normalizedEmail,
            password: passwordHash,
            isEmailVerified: false,
            twoFactorEnabled: false,
        });
        try {
            await sendVerificationEmail(newlyCreatedUser.email, newlyCreatedUser.id);
        }
        catch (emailError) {
            console.error("Failed to send verification email:", emailError);
            return res.status(201).json({
                message: "Account created, but verification email could not be sent. Please request a new link.",
                user: {
                    id: newlyCreatedUser.id,
                    name: newlyCreatedUser.name,
                    email: newlyCreatedUser.email,
                    isEmailVerified: newlyCreatedUser.isEmailVerified,
                },
            });
        }
        return res.status(201).json({
            message: "User registered",
            user: {
                id: newlyCreatedUser.id,
                name: newlyCreatedUser.name,
                email: newlyCreatedUser.email,
                isEmailVerified: newlyCreatedUser.isEmailVerified,
            },
        });
    }
    catch (error) {
        console.error("Register error:", error);
        return res.status(500).json({
            message: "Internal Error",
        });
    }
}
async function resendVerificationHandler(req, res) {
    const result = auth_schema_js_1.resendVerificationSchema.safeParse(req.body);
    if (!result.success) {
        return res.status(400).json({
            message: "Invalid data",
            errors: result.error.flatten(),
        });
    }
    const normalizedEmail = result.data.email.toLowerCase().trim();
    const genericMessage = "If an unverified account with this email exists, a verification link has been sent.";
    try {
        const user = await User_models_js_1.User.findOne({ email: normalizedEmail });
        if (user && !user.isEmailVerified) {
            await sendVerificationEmail(user.email, user.id);
        }
        return res.status(200).json({ message: genericMessage });
    }
    catch (error) {
        console.error("Resend verification error:", error);
        return res.status(500).json({ message: "Internal Error" });
    }
}
async function verifyEmailHandler(req, res) {
    const token = typeof req.query.token === "string" ? req.query.token : undefined;
    if (!token) {
        return res.status(400).json({ message: "Verification token is missing" });
    }
    try {
        let payload;
        try {
            payload = jsonwebtoken_1.default.verify(token, getJwtAccessSecret(), {
                algorithms: ["HS256"],
            });
        }
        catch {
            return res.status(400).json({ message: "Invalid or expired verification token" });
        }
        if (payload.purpose !== "email-verify") {
            return res.status(400).json({ message: "Invalid verification token" });
        }
        const user = await User_models_js_1.User.findById(payload.sub);
        if (!user) {
            return res.status(400).json({ message: "User not found" });
        }
        if (user.isEmailVerified) {
            return res.json({ message: "Email is already verified" });
        }
        user.isEmailVerified = true;
        await user.save();
        return res.json({ message: "Email is now verified, please log in" });
    }
    catch (error) {
        console.error("Verify email error:", error);
        return res.status(500).json({
            message: "Internal Error",
        });
    }
}
async function loginHandler(req, res) {
    try {
        const result = auth_schema_js_1.loginSchema.safeParse(req.body);
        if (!result.success) {
            return res.status(400).json({
                message: "Invalid data",
                errors: result.error.flatten(),
            });
        }
        const { email, password } = result.data;
        const normalizedEmail = email.toLowerCase().trim();
        const user = await User_models_js_1.User.findOne({ email: normalizedEmail });
        if (!user || !user.password) {
            return res.status(400).json({
                message: "Invalid email or password",
            });
        }
        const ok = await (0, hash_js_1.checkPassword)(password, user.password);
        if (!ok) {
            return res.status(400).json({
                message: "Invalid email or password",
            });
        }
        if (!user.isEmailVerified) {
            return res.status(403).json({
                message: "Please verify your email before logging in",
            });
        }
        const accessToken = (0, token_js_1.createAccessToken)(user.id, Number(user.tokenVersion), user.role);
        const refreshToken = (0, token_js_1.createRefreshToken)(user.id, Number(user.tokenVersion), user.role);
        user.refreshTokenHash = hashToken(refreshToken);
        await user.save();
        res.cookie("refreshToken", refreshToken, {
            ...getRefreshCookieOptions(),
            maxAge: 7 * 24 * 60 * 60 * 1000,
        });
        return res.status(200).json({
            message: "Login success",
            accessToken,
            user: formatUser(user),
        });
    }
    catch (error) {
        console.error("Login error:", error);
        return res.status(500).json({
            message: "Internal Error",
        });
    }
}
async function refreshHandler(req, res) {
    try {
        const token = req.cookies?.refreshToken;
        if (!token) {
            return res.status(401).json({ message: "Refresh token missing" });
        }
        let payload;
        try {
            payload = (0, token_js_1.verifyRefreshToken)(token);
        }
        catch {
            return res.status(401).json({ message: "Invalid or expired refresh token" });
        }
        const user = await User_models_js_1.User.findById(payload.sub);
        if (!user) {
            return res.status(401).json({ message: "User not found" });
        }
        if (user.tokenVersion !== payload.tokenVersion) {
            return res.status(401).json({ message: "Refresh token invalidated" });
        }
        // Refresh token rotation & reuse detection
        const presentedHash = hashToken(token);
        if (user.refreshTokenHash && user.refreshTokenHash !== presentedHash) {
            // Possible token theft/reuse: revoke all sessions for this user
            user.tokenVersion = Number(user.tokenVersion) + 1;
            user.refreshTokenHash = undefined;
            await user.save();
            res.clearCookie("refreshToken", getRefreshCookieOptions());
            return res.status(401).json({ message: "Refresh token reuse detected. Please log in again." });
        }
        const newAccessToken = (0, token_js_1.createAccessToken)(user.id, Number(user.tokenVersion), user.role);
        const newRefreshToken = (0, token_js_1.createRefreshToken)(user.id, Number(user.tokenVersion), user.role);
        user.refreshTokenHash = hashToken(newRefreshToken);
        await user.save();
        res.cookie("refreshToken", newRefreshToken, {
            ...getRefreshCookieOptions(),
            maxAge: 7 * 24 * 60 * 60 * 1000,
        });
        return res.status(200).json({
            message: "Token refreshed",
            accessToken: newAccessToken,
            user: formatUser(user),
        });
    }
    catch (error) {
        console.error("Refresh error:", error);
        return res.status(500).json({
            message: "Internal Error",
        });
    }
}
async function logoutHandler(req, res) {
    const token = req.cookies?.refreshToken;
    if (token) {
        try {
            const payload = (0, token_js_1.verifyRefreshToken)(token);
            await User_models_js_1.User.findByIdAndUpdate(payload.sub, {
                $inc: { tokenVersion: 1 },
                $unset: { refreshTokenHash: 1 },
            });
        }
        catch {
            // token already invalid/expired — nothing to invalidate server-side
        }
    }
    res.clearCookie("refreshToken", getRefreshCookieOptions());
    return res.status(200).json({
        message: "User logged out",
    });
}
async function forgotPasswordhandler(req, res) {
    const result = auth_schema_js_1.forgotPasswordSchema.safeParse(req.body);
    if (!result.success) {
        return res.status(400).json({
            message: "Invalid data",
            errors: result.error.flatten(),
        });
    }
    const normalizedEmail = result.data.email.toLowerCase().trim();
    const genericMessage = "If an account with this email exists, we will send you a reset link.";
    try {
        const user = await User_models_js_1.User.findOne({ email: normalizedEmail });
        if (!user) {
            return res.json({ message: genericMessage });
        }
        const rawToken = crypto_1.default.randomBytes(32).toString("hex");
        const tokenHash = hashToken(rawToken);
        user.resetPassword = tokenHash;
        user.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000);
        await user.save();
        const resetUrl = `${getAppURL()}/auth/reset-password?token=${encodeURIComponent(rawToken)}`;
        await (0, nodeMailer_js_1.sendEmail)(user.email, "Reset Your Password", `<p>You requested a password reset. Click the link below to reset your password:</p>
       <p><a href="${resetUrl}">${resetUrl}</a></p>`);
        return res.json({ message: genericMessage });
    }
    catch (error) {
        console.error("Forgot password error:", error);
        return res.status(500).json({
            message: "Internal Error",
        });
    }
}
async function resetPasswordHandler(req, res) {
    const result = auth_schema_js_1.resetPasswordSchema.safeParse(req.body);
    if (!result.success) {
        return res.status(400).json({
            message: "Invalid data",
            errors: result.error.flatten(),
        });
    }
    const { token, password } = result.data;
    try {
        const tokenHash = hashToken(token);
        const user = await User_models_js_1.User.findOne({
            resetPassword: tokenHash,
            resetPasswordExpires: { $gt: new Date() },
        });
        if (!user) {
            return res.status(400).json({ message: "Invalid or expired token" });
        }
        user.password = await (0, hash_js_1.hashPassword)(password);
        user.set("resetPassword", undefined);
        user.set("resetPasswordExpires", undefined);
        user.set("refreshTokenHash", undefined);
        user.tokenVersion = Number(user.tokenVersion) + 1;
        await user.save();
        return res.json({
            message: "Password reset successfully",
        });
    }
    catch (err) {
        console.error("Reset password error:", err);
        return res.status(500).json({
            message: "Internal Error",
        });
    }
}
async function meHandler(req, res) {
    const user = req.user;
    return res.status(200).json({
        user: formatUser(user),
    });
}
function getGoogleOAuthConfig() {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const callbackUrl = process.env.GOOGLE_CALLBACK_URL;
    if (!clientId || !clientSecret || !callbackUrl) {
        return null;
    }
    return { clientId, clientSecret, callbackUrl };
}
function getOAuthStateCookieOptions() {
    const isProd = process.env.NODE_ENV === "production" || Boolean(process.env.RENDER);
    return {
        httpOnly: true,
        secure: isProd,
        sameSite: "lax",
        path: "/",
    };
}
async function googleAuthStartHandler(_req, res) {
    const config = getGoogleOAuthConfig();
    if (!config) {
        return res.redirect(`${getAppURL()}/login?error=${encodeURIComponent("Google sign-in is not configured yet.")}`);
    }
    const state = crypto_1.default.randomBytes(32).toString("hex");
    res.cookie("oauthState", state, {
        ...getOAuthStateCookieOptions(),
        maxAge: 10 * 60 * 1000, // 10 minutes
    });
    const params = new URLSearchParams({
        client_id: config.clientId,
        redirect_uri: config.callbackUrl,
        response_type: "code",
        scope: "openid email profile",
        state,
        prompt: "select_account",
    });
    return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
}
async function googleAuthCallback(req, res) {
    const frontendUrl = getAppURL();
    const redirectWithError = (msg) => res.redirect(`${frontendUrl}/login?error=${encodeURIComponent(msg)}`);
    const config = getGoogleOAuthConfig();
    if (!config) {
        return redirectWithError("Google sign-in is not configured yet.");
    }
    const oauthError = typeof req.query.error === "string" ? req.query.error : undefined;
    if (oauthError) {
        return redirectWithError("Google sign-in was cancelled.");
    }
    const code = typeof req.query.code === "string" ? req.query.code : undefined;
    const returnedState = typeof req.query.state === "string" ? req.query.state : undefined;
    const storedState = typeof req.cookies?.oauthState === "string" ? req.cookies.oauthState : undefined;
    res.clearCookie("oauthState", getOAuthStateCookieOptions());
    if (!code || !returnedState || !storedState) {
        return redirectWithError("Invalid Google sign-in session. Please try again.");
    }
    const returnedBuf = Buffer.from(returnedState);
    const storedBuf = Buffer.from(storedState);
    if (returnedBuf.length !== storedBuf.length || !crypto_1.default.timingSafeEqual(returnedBuf, storedBuf)) {
        return redirectWithError("Google sign-in state mismatch. Please try again.");
    }
    try {
        // 1. Exchange authorization code for Google access token
        const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
                code,
                client_id: config.clientId,
                client_secret: config.clientSecret,
                redirect_uri: config.callbackUrl,
                grant_type: "authorization_code",
            }),
        });
        if (!tokenRes.ok) {
            console.error("Google token exchange failed:", await tokenRes.text());
            return redirectWithError("Could not complete Google sign-in. Please try again.");
        }
        const tokenData = (await tokenRes.json());
        if (!tokenData.access_token) {
            return redirectWithError("Could not complete Google sign-in.");
        }
        // 2. Fetch verified user profile from Google
        const profileRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
            headers: { Authorization: `Bearer ${tokenData.access_token}` },
        });
        if (!profileRes.ok) {
            console.error("Google userinfo failed:", await profileRes.text());
            return redirectWithError("Could not read your Google profile.");
        }
        const profile = (await profileRes.json());
        if (!profile.sub || !profile.email || !profile.email_verified) {
            return redirectWithError("Your Google account must have a verified email address.");
        }
        const normalizedEmail = profile.email.toLowerCase().trim();
        const displayName = (profile.name?.trim() || normalizedEmail.split("@")[0]).slice(0, 100);
        // 3. Find existing user by googleId or email, or create a new student account
        let user = await User_models_js_1.User.findOne({ googleId: profile.sub });
        let isNewUser = false;
        if (!user) {
            user = await User_models_js_1.User.findOne({ email: normalizedEmail });
            if (user) {
                user.googleId = profile.sub;
                user.isEmailVerified = true;
            }
            else {
                isNewUser = true;
                user = new User_models_js_1.User({
                    name: displayName,
                    email: normalizedEmail,
                    googleId: profile.sub,
                    isEmailVerified: true,
                    twoFactorEnabled: false,
                    role: "student",
                });
            }
        }
        // 4. Issue rotated refresh token cookie AND a 60s single-use exchange code
        const refreshToken = (0, token_js_1.createRefreshToken)(user.id, Number(user.tokenVersion), user.role);
        user.refreshTokenHash = hashToken(refreshToken);
        await user.save();
        res.cookie("refreshToken", refreshToken, {
            ...getRefreshCookieOptions(),
            maxAge: 7 * 24 * 60 * 60 * 1000,
        });
        const destination = isNewUser || !user.onboardingCompleted ? "/onboarding" : "/dashboard";
        const exchangeCode = issueOAuthExchangeCode(user.id);
        return res.redirect(`${frontendUrl}/auth/google-callback?code=${encodeURIComponent(exchangeCode)}&next=${encodeURIComponent(destination)}`);
    }
    catch (error) {
        console.error("Google OAuth callback error:", error);
        return redirectWithError("Google sign-in failed. Please try again.");
    }
}
async function googleExchangeHandler(req, res) {
    const code = typeof req.body?.code === "string" ? req.body.code : "";
    if (!code) {
        return res.status(400).json({ message: "Missing OAuth exchange code" });
    }
    const codeHash = hashToken(code);
    const entry = oauthExchangeCodes.get(codeHash);
    oauthExchangeCodes.delete(codeHash); // single-use
    if (!entry || entry.expiresAt <= Date.now()) {
        return res.status(401).json({ message: "OAuth sign-in code expired. Please try again." });
    }
    try {
        const user = await User_models_js_1.User.findById(entry.userId);
        if (!user) {
            return res.status(401).json({ message: "User not found" });
        }
        const accessToken = (0, token_js_1.createAccessToken)(user.id, Number(user.tokenVersion), user.role);
        const refreshToken = (0, token_js_1.createRefreshToken)(user.id, Number(user.tokenVersion), user.role);
        user.refreshTokenHash = hashToken(refreshToken);
        await user.save();
        res.cookie("refreshToken", refreshToken, {
            ...getRefreshCookieOptions(),
            maxAge: 7 * 24 * 60 * 60 * 1000,
        });
        return res.status(200).json({
            message: "Google login success",
            accessToken,
            user: formatUser(user),
        });
    }
    catch (error) {
        console.error("Google exchange error:", error);
        return res.status(500).json({ message: "Internal Error" });
    }
}
