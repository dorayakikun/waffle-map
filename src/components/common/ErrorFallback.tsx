import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";

type Props = {
  message: string;
  onReset: () => void;
};

export function ErrorFallback(props: Props) {
  return (
    <div className="wm-error-boundary">
      <Banner
        status="error"
        title="Something went wrong"
        description={props.message}
        collapsible={false}
        endContent={
          <Button label="Try again" variant="destructive" size="sm" onClick={props.onReset} />
        }
      />
    </div>
  );
}
