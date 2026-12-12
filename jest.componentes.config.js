// Los tests de componentes: JSX con el compilador de Next (next/jest), sin
// navegador. Se renderiza a HTML con react-dom/server, que alcanza para fijar
// qué dibuja cada pieza. Los tests de lib siguen en jest.config.js, sin
// transformar.
import nextJest from "next/jest.js";

const crear = nextJest({ dir: "./" });

export default crear({
  testEnvironment: "node",
  testMatch: ["<rootDir>/pruebas/componentes/**/*.test.js"],
  moduleNameMapper: { "^@/(.*)$": "<rootDir>/src/$1" },
});
