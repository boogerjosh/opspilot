import * as React from "react";

const handler: ProxyHandler<Record<string, React.FC<React.SVGProps<SVGSVGElement>>>> = {
  get: (_target, prop: string) => {
    const Icon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
      <svg data-testid={`icon-${prop}`} {...props} />
    );
    Icon.displayName = prop;
    return Icon;
  },
};

module.exports = new Proxy({}, handler);
