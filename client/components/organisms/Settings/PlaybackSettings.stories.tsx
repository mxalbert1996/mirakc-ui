import type { Meta, StoryObj } from "@storybook/react-vite";
import PlaybackSettings from "./PlaybackSettings.tsx";

const meta = {
  title: "organisms/Settings/PlaybackSettings",
  component: PlaybackSettings,
  decorators: [
    (Story) => (
      <div style={{ padding: 24, maxWidth: 640 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof PlaybackSettings>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
