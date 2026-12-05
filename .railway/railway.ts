import { defineRailway, github, project, service } from "railway/iac";
// This repository manages only its own resources in the environment. Other
// repositories export their own partial name.
// See https://docs.railway.com/infrastructure-as-code#multi-repo-projects
export const partial = "personal-web-app-api";
export default defineRailway(() => {
  const personalWebAppApi = service("personal-web-app-api", {
    source: github("justcallmepratt/personal-web-app", { branch: "main", checkSuites: true, rootDirectory: "backend" }),
    build: { buildEnvironment: "V3", builder: "dockerfile", dockerfilePath: "Dockerfile", watchPatterns: ["/backend/**"] },
    start: "java -Djava.security.egd=file:/dev/./urandom -jar app.jar",
    healthcheck: "/actuator/health",
    healthcheckTimeout: 60,
    replicas: { "sfo": 1 },
  });

  return project("kafka-demo", {
    variables: { managed: false },
    resources: [personalWebAppApi],
  });
});
