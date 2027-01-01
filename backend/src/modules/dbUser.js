const mongoose = require("mongoose");
const bcrypt = require("bcrypt");

const userSchema = mongoose.Schema(
  {
    fname: { type: String, trim: true, required: [true, "first name is required"], minLength: 3, maxLength: 30 },
    lname: { type: String, trim: true, required: [true, "Last name is required"], minLength: 3, maxLength: 30 },
    username: { type: String, required: [true, "the username is required"], unique: true, minLength: 5, trim: true, maxLength: 100 },
    mail: {
      type: String, required: [true, "this mail is required"], lowercase: true, trim: true,
      validate: { validator: (email) => /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email), message: (obj) => `${obj.value} is not valid` },
      unique: true,
    },
    image: { type: String, default: "" },
    jobTitle: { type: String, trim: true, default: "", maxlength: 80 },
    aboutMe: { type: String, trim: true, default: "", maxlength: 300 },
    lastLoginAt: { type: Date, default: null },
    lastLoginMethod: { type: String, enum: ["local", "google"], default: null },
    lastActivityAt: { type: Date, default: null },
    lastActivityAction: { type: String, default: "" },
    password: { type: String, required: function () { return this.authProvider === "local"; }, minLength: [8, "Password must be at least 8 characters"] },
    authProvider: { type: String, enum: ["local", "google"], default: "local" },
    googleId: String,
    resetTokenHash: { type: String, select: false },
    role: { type: String, enum: ["user", "Admin"], default: "user" },
    platformRole: { type: String, enum: ["user", "platformAdmin", "superAdmin"], default: "user", index: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  {
    timestamps: true,
    toJSON: { transform: (doc, ret) => {
      delete ret.password; delete ret.googleId; delete ret.resetTokenHash; delete ret.__v;
      if (!ret.platformRole || ret.platformRole === "user" && ret.role === "Admin") ret.platformRole = ret.role === "Admin" ? "platformAdmin" : "user";
      if (ret.isActive === undefined) ret.isActive = true;
      return ret;
    } },
  },
);

// Enforce one platform-wide Super Admin at the database level.
userSchema.index(
  { platformRole: 1 },
  { unique: true, partialFilterExpression: { platformRole: "superAdmin" } },
);

userSchema.pre("save", async function () {
  if (this.role === "Admin" && this.platformRole === "user") this.platformRole = "platformAdmin";
  if (this.isModified("password") && this.password) this.password = await bcrypt.hash(this.password, 10);
});

module.exports = mongoose.model("users", userSchema);
