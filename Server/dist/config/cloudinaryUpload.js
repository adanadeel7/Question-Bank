"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.uploadBufferToCloudinary = uploadBufferToCloudinary;
exports.deleteFromCloudinary = deleteFromCloudinary;
const cloudinary_js_1 = __importDefault(require("./cloudinary.js"));
function uploadBufferToCloudinary(buffer) {
    return new Promise((resolve, reject) => {
        const stream = cloudinary_js_1.default.uploader.upload_stream({
            folder: "questions",
            resource_type: "image",
            allowed_formats: ["png", "jpg", "jpeg", "webp"],
        }, (error, result) => {
            if (error || !result)
                return reject(error ?? new Error("Cloudinary upload failed"));
            resolve({ url: result.secure_url, publicId: result.public_id });
        });
        stream.end(buffer);
    });
}
async function deleteFromCloudinary(publicId) {
    await cloudinary_js_1.default.uploader.destroy(publicId, { resource_type: "image" });
}
