import { act, StrictMode } from "react";
import { MemoryRouter } from "react-router";
import { expect, it } from "vite-plus/test";
import { App } from "../../../App";
import { ThemeProvider } from "../../theme/ThemeContext";
import { STORAGE_KEY } from "../../theme/theme-core";
import { mount } from "../../../test/setup";

const renderStrict = () =>
  mount(
    <StrictMode>
      <ThemeProvider>
        <MemoryRouter>
          <App />
        </MemoryRouter>
      </ThemeProvider>
    </StrictMode>,
  );

const expectCloudTrack = (host: HTMLElement, theme: "light" | "dark") => {
  const skyline = host.querySelector(".site-skyline");
  const svg = skyline?.querySelector("svg");
  const id = theme === "light" ? "g90" : "g89";
  const tracks = skyline?.querySelectorAll(".site-skyline__cloud-track");
  expect(tracks).toHaveLength(1);

  const track = tracks?.[0];
  expect(track?.parentElement?.id).toBe(theme === "light" ? "day" : "night");
  expect(track?.firstElementChild?.id).toBe(id);
  expect(
    [...(track?.querySelectorAll("use") ?? [])].map((copy) => [
      copy.getAttribute("href"),
      copy.getAttribute("x"),
    ]),
  ).toEqual([
    [`#${id}`, "-960"],
    [`#${id}`, "960"],
  ]);
  expect(svg?.querySelectorAll(".site-skyline__cloud-track")).toHaveLength(1);
  expect(svg?.querySelectorAll(`#${id}`)).toHaveLength(1);
};

it("keeps one cloud track through StrictMode replay and theme changes", () => {
  localStorage.setItem(STORAGE_KEY, "light");
  const host = renderStrict();
  expectCloudTrack(host, "light");

  const select = host.querySelector<HTMLSelectElement>("#theme-preference")!;
  act(() => {
    select.value = "dark";
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(document.documentElement.dataset.theme).toBe("dark");
  expectCloudTrack(host, "dark");
});
