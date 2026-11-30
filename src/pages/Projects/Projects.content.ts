export type Project = {
  id: string;
  title: string;
  description: string;
  type?: string;
  stack: readonly string[];
  appUrl?: string;
  projectUrl?: string;
  screenshotLightUrl?: string;
  screenshotDarkUrl?: string;
  fitImage?: boolean;
};

export const projectsContent = {
  title: "Projects",
  introduction: "Selected projects and experiments.",
  stackLabel: "Project stack",
  appLink: "View app",
  projectLink: "Source code",
  projects: [
    {
      id: "project-01",
      title: "Bite",
      description: "A web app experiment.",
      stack: ["React", "TypeScript", "React Router", "Vite+"],
      appUrl: "https://bite-psi-lac.vercel.app/",
      projectUrl: "https://github.com/rosenberg-c/bite",
      screenshotLightUrl:
        "https://raw.githubusercontent.com/rosenberg-c/bite/refs/heads/main/docs/screenshots/screenshot-light.png",
      screenshotDarkUrl:
        "https://raw.githubusercontent.com/rosenberg-c/bite/refs/heads/main/docs/screenshots/screenshot-dark.png",
    },
    {
      id: "quiz",
      title: "Quiz",
      description:
        "A quiz app built with React, TypeScript, React Router, and Vite+.",
      stack: ["React", "TypeScript", "React Router", "Vite+"],
      appUrl: "https://quiz-henna-eight.vercel.app",
      projectUrl: "https://github.com/rosenberg-c/quiz",
      screenshotLightUrl:
        "https://raw.githubusercontent.com/rosenberg-c/quiz/refs/heads/main/docs/screenshots/screenshot-light.png",
      screenshotDarkUrl:
        "https://raw.githubusercontent.com/rosenberg-c/quiz/refs/heads/main/docs/screenshots/screenshot-dark.png",
    },
    {
      id: "spicy",
      title: "Spicy",
      description:
        "AI tooling for the CLI, Neovim, and Hammerspoon built on the OpenCode API.",
      stack: ["CLI", "Neovim", "Hammerspoon"],
      projectUrl: "https://github.com/rosenberg-c/spicy",
    },
    {
      id: "softwrap",
      title: "Softwrap",
      description:
        "Centered floating and fixed-width split reading views for Neovim.",
      stack: ["Lua", "Neovim"],
      projectUrl: "https://github.com/rosenberg-c/softwrap",
      screenshotLightUrl:
        "https://raw.githubusercontent.com/rosenberg-c/softwrap/refs/heads/main/docs/screenshots/softwrap.png",
    },
    {
      id: "midiverse",
      title: "MIDIVerse",
      description: "A macOS app for manipulating MIDI data and streams.",
      stack: ["SwiftUI", "macOS"],
      appUrl:
        "https://apps.apple.com/se/app/midiverse/id6740984664?l=en-GB&mt=12",
      screenshotLightUrl:
        "https://raw.githubusercontent.com/rosenberg-c/MIDIverse-docs/refs/heads/main/screenshots/01.png",
      fitImage: true,
    },
    {
      id: "octop",
      title: "Octop",
      description:
        "A terminal monitor for OpenCode sessions and subagents, showing status and estimated context usage.",
      stack: ["Python", "CLI", "OpenCode"],
      projectUrl: "https://github.com/rosenberg-c/octop",
      screenshotLightUrl:
        "https://raw.githubusercontent.com/rosenberg-c/octop/refs/heads/main/docs/screenshots/octop.png",
    },
    {
      id: "muxler",
      title: "Muxler",
      description:
        "An iTerm2 and tmux workspace setup for local and remote development sessions.",
      stack: ["Zsh", "tmux", "iTerm2", "SSH"],
      projectUrl: "https://github.com/rosenberg-c/muxler",
    },
    {
      id: "portfolio",
      title: "Portfolio",
      description:
        "A personal portfolio website built with React, TypeScript, React Router, and Vite+.",
      stack: ["React", "TypeScript", "React Router", "Vite+"],
      appUrl: "https://portfolio-rho-blue-35.vercel.app/",
      projectUrl: "https://github.com/rosenberg-c/portfolio",
      screenshotLightUrl:
        "https://raw.githubusercontent.com/rosenberg-c/portfolio/refs/heads/main/docs/screenshots/screenshot-light.png",
      screenshotDarkUrl:
        "https://raw.githubusercontent.com/rosenberg-c/portfolio/refs/heads/main/docs/screenshots/screenshot-dark.png",
    },
    {
      id: "webcv",
      title: "WebCV",
      description: "A personal CV website with content managed in JSON.",
      stack: ["TypeScript", "Vite+", "CSS", "JSON"],
      appUrl: "https://webcv-umber.vercel.app/",
      projectUrl: "https://github.com/rosenberg-c/webcv",
      screenshotDarkUrl:
      "https://raw.githubusercontent.com/rosenberg-c/webcv/refs/heads/master/docs/screenshots/screenshot-dark.png",
    },
    {
      id: "date-time",
      title: "Date Time",
      description: "A date and time app with a calendar view.",
      stack: ["Typescript", "React"],
      appUrl: "https://date-time-mu.vercel.app/",
      screenshotDarkUrl: "/screenshots/date-time/screenshot-dark.png",
      screenshotLightUrl: "/screenshots/date-time/screenshot-light.png",
    },
  ] satisfies readonly Project[],
} as const;
