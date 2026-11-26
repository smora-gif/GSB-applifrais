// frontend/vite.config.js — rien de spécial, juste le plugin React
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({ plugins: [react()] });
