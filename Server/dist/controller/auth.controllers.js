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
// Precomputed valid bcrypt cost-12 hash used to equalize login timing when account doesn't exist
const DUMMY_BCRYPT_HASH = "$2b$12$C6UzMDM.H6dfI/f/IKxGhu6/7e2xQ4a1b5Y9yR8V7n8W0kY6K1q2e";
function getJwtAccessSecret() {
    const secret = process.env.JWT_ACCESS_SECRET;
    if (!secret) {
        throw new Error("JWT_ACCESS_SECRET is not defined in environment variables");
    }
    return secret;
}
// Separate key for email verification tokens (never reuses raw JWT_ACCESS_SECRET)
function getEmailVerifySecret() {
    if (process.env.JWT_VERIFY_SECRET) {
        return process.env.JWT_VERIFY_SECRET;
    }
    return crypto_1.default
        .createHmac("sha256", getJwtAccessSecret())
        .update("question-bank:email-verify:v1")
        .digest("hex");
}
function getAppURL() {
    return (process.env.APP_URL || "http://localhost:5173").replace(/\/+$/, "");
}
function hashToken(token) {
    return crypto_1.default.createHash("sha256").update(token).digest("hex");
}
function safeEqualString(a, b) {
    const bufA = Buffer.from(a, "utf8");
    const bufB = Buffer.from(b, "utf8");
    if (bufA.length !== bufB.length)
        return false;
    return crypto_1.default.timingSafeEqual(bufA, bufB);
}
function getRefreshCookieOptions() {
    const isProd = process.env.NODE_ENV === "production" || Boolean(process.env.RENDER);
    const sameSiteEnv = process.env.COOKIE_SAME_SITE;
    const sameSite = sameSiteEnv ?? (isProd ? "none" : "lax");
    return {
        httpOnly: true,
        secure: isProd || sameSite === "none",
        sameSite,
        path: "/",
    };
}
// Bounded per-email cooldown (60s) to prevent email bombing on reset/verification endpoints
const MAX_COOLDOWN_ENTRIES = 2000;
const EMAIL_COOLDOWN_MS = 60 * 1000;
const emailCooldowns = new Map();
function isEmailOnCooldown(key) {
    const now = Date.now();
    const expiresAt = emailCooldowns.get(key);
    if (expiresAt && expiresAt > now) {
        return true;
    }
    if (emailCooldowns.size >= MAX_COOLDOWN_ENTRIES) {
        for (const [k, exp] of emailCooldowns.entries()) {
            if (exp <= now)
                emailCooldowns.delete(k);
        }
        if (emailCooldowns.size >= MAX_COOLDOWN_ENTRIES) {
            const oldestKey = emailCooldowns.keys().next().value;
            if (oldestKey)
                emailCooldowns.delete(oldestKey);
        }
    }
    emailCooldowns.set(key, now + EMAIL_COOLDOWN_MS);
    return false;
}
// Bounded short-lived single-use OAuth exchange codes (60s TTL, max 500 entries)
const MAX_OAUTH_CODES = 500;
const oauthExchangeCodes = new Map();
function issueOAuthExchangeCode(userId) {
    const now = Date.now();
    for (const [key, entry] of oauthExchangeCodes.entries()) {
        if (entry.expiresAt <= now)
            oauthExchangeCodes.delete(key);
    }
    while (oauthExchangeCodes.size >= MAX_OAUTH_CODES) {
        const oldestKey = oauthExchangeCodes.keys().next().value;
        if (!oldestKey)
            break;
        oauthExchangeCodes.delete(oldestKey);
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
        subjectRequests: (user.subjectRequests ?? []).map((r) => ({
            code: r.code,
            reason: r.reason ?? "",
            status: r.status,
            requestedAt: r.requestedAt,
            reviewedAt: r.reviewedAt,
        })),
    };
}
function createVerifyUrl(userId) {
    const verifyToken = jsonwebtoken_1.default.sign({
        sub: userId,
        purpose: "email-verify",
    }, getEmailVerifySecret(), {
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
            // Equalize timing and avoid explicit account enumeration
            await (0, hash_js_1.hashPassword)(password);
            return res.status(201).json({
                message: "If this email is eligible, a verification link has been sent.",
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
        }
        return res.status(201).json({
            message: "If this email is eligible, a verification link has been sent.",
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
        if (isEmailOnCooldown(`verify:${normalizedEmail}`)) {
            return res.status(200).json({ message: genericMessage });
        }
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
    const result = auth_schema_js_1.verifyEmailSchema.safeParse(req.body);
    if (!result.success) {
        return res.status(400).json({ message: "Verification token is missing or invalid" });
    }
    const { token } = result.data;
    try {
        let payload;
        try {
            payload = jsonwebtoken_1.default.verify(token, getEmailVerifySecret(), {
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
            // Equalize bcrypt timing to prevent timing-based account enumeration
            await (0, hash_js_1.checkPassword)(password, DUMMY_BCRYPT_HASH);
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
        const presentedHash = hashToken(token);
        if (!user.refreshTokenHash || !safeEqualString(user.refreshTokenHash, presentedHash)) {
            if (user.refreshTokenHash) {
                user.tokenVersion = Number(user.tokenVersion) + 1;
                user.refreshTokenHash = undefined;
                await user.save();
            }
            res.clearCookie("refreshToken", getRefreshCookieOptions());
            return res.status(401).json({ message: "Refresh token invalidated. Please log in again." });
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
        if (isEmailOnCooldown(`reset:${normalizedEmail}`)) {
            return res.json({ message: genericMessage });
        }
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
        maxAge: 10 * 60 * 1000,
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
        let user = await User_models_js_1.User.findOne({ googleId: profile.sub });
        let isNewUser = false;
        if (!user) {
            user = await User_models_js_1.User.findOne({ email: normalizedEmail });
            if (user) {
                if (!user.isEmailVerified) {
                    // Prevent pre-account takeover: wipe any unverified attacker-set password
                    user.set("password", undefined);
                    user.set("resetPassword", undefined);
                    user.set("resetPasswordExpires", undefined);
                    user.tokenVersion = Number(user.tokenVersion) + 1;
                    user.googleId = profile.sub;
                    user.isEmailVerified = true;
                }
                else if (user.password || user.role === "admin") {
                    // Do not silently auto-link verified password/admin accounts without password re-auth
                    return redirectWithError("An account with this email already exists. Please sign in with your email and password.");
                }
                else {
                    user.googleId = profile.sub;
                }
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
    oauthExchangeCodes.delete(codeHash);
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
