// Keep both Inkscape day/night layers editable in the optimized skyline.
export default {
  plugins: [
    {
      name: "preset-default",
      params: {
        overrides: {
          // Keep semantic layer and reusable geometry IDs editable in the optimized file.
          cleanupIds: false,
          collapseGroups: false,
          removeHiddenElems: false,
          removeEditorsNSData: false,
        },
      },
    },
  ],
};
