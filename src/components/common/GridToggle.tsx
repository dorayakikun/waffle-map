import { Switch } from "@astryxdesign/core/Switch";

export type Props = {
  enableGrid: boolean;
  id: string;
  handleChanged: (details: { checked: boolean }) => void;
  title: string;
};

export const GridToggle = (props: Props) => {
  return (
    <div id={props.id} className="wm-toggle" data-active={props.enableGrid}>
      <Switch
        label={props.title}
        value={props.enableGrid}
        onChange={(checked) => props.handleChanged({ checked })}
        size="sm"
        labelPosition="start"
        labelSpacing="spread"
        width="100%"
      />
    </div>
  );
};
