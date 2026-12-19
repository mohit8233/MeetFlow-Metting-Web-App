const checkEnv = () => {
  const requiredVariables = [
    "MONGO_URI",
    "JWT_SECRET",
    "JWT_REFRESH_SECRET",
    "CLIENT_URL",
  ];

  const missingVariables = requiredVariables.filter(
    (key) => !process.env[key]
  );

  if (missingVariables.length > 0) {
    console.error(
      "Missing environment variables:",
      missingVariables.join(", ")
    );
    process.exit(1);
  }

  console.log("Environment variables checked successfully");
};

export default checkEnv;