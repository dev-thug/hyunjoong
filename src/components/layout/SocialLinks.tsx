import { Github, Linkedin, Twitter } from "lucide-react";
import { SOCIAL_LINK_MAP } from "@/constants";

const ICON_LINKS = [
  { Icon: Github, ...SOCIAL_LINK_MAP.github },
  { Icon: Linkedin, ...SOCIAL_LINK_MAP.linkedin },
  { Icon: Twitter, ...SOCIAL_LINK_MAP.x },
];

interface SocialLinksProps {
  /** Size and text color of each round link; the rest of the look is shared. */
  readonly linkClassName: string;
}

const SocialLinks = ({ linkClassName }: SocialLinksProps) =>
  ICON_LINKS.map(({ Icon, href, label, ariaLabel }) => (
    <a
      key={label}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`${linkClassName} rounded-full border border-gray-800 flex items-center justify-center hover:text-white hover:border-white/20 transition-all`}
      aria-label={ariaLabel}
    >
      <Icon size={18} />
    </a>
  ));

export default SocialLinks;
