export default {
  testEnvironment: "node",
  testMatch: ["<rootDir>/pruebas/**/*.test.js"],
  // Los de componentes llevan JSX: van con jest.componentes.config.js.
  testPathIgnorePatterns: ["/node_modules/", "<rootDir>/pruebas/componentes/"],
  transform: {},
  collectCoverageFrom: [
    "src/lib/**/*.js",
    // Estos módulos son proveedores de React y contienen JSX. Se cubrirán
    // cuando agreguemos tests de componentes con un entorno de navegador.
    "!src/lib/auth.js",
    "!src/lib/datos.js",
  ],
  coverageDirectory: "coverage",
  reporters: ["default", "<rootDir>/pruebas/reporters/pruebas-omitidas.cjs"],
};
