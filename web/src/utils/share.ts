export const isShareType = (value: unknown): value is 'sub' | 'col' | 'file' => {
  return value === 'sub' || value === 'col' || value === 'file';
};

interface ShareIconSourceLike {
  icon?: string | null;
  isIconColor?: boolean | null;
  iconFit?: ImageFit | null;
}

export interface ShareDisplayIconState {
  icon: string;
  isIconColor: boolean;
  iconFit?: ImageFit | null;
}

const normalizeIconUrl = (value?: string | null) => {
  return typeof value === 'string' ? value.trim() : '';
};

export const resolveShareDisplayIconState = ({
  share,
  source,
  fallbackIcon,
}: {
  share?: ShareIconSourceLike | null;
  source?: ShareIconSourceLike | null;
  fallbackIcon: string;
}): ShareDisplayIconState => {
  const shareIcon = normalizeIconUrl(share?.icon);
  if (shareIcon) {
    return {
      icon: shareIcon,
      isIconColor: share?.isIconColor !== false,
      iconFit: share?.iconFit,
    };
  }

  const sourceIcon = normalizeIconUrl(source?.icon);
  if (sourceIcon) {
    return {
      icon: sourceIcon,
      isIconColor: source?.isIconColor !== false,
      iconFit: share?.iconFit ?? source?.iconFit,
    };
  }

  return {
    icon: fallbackIcon,
    isIconColor: true,
    iconFit: share?.iconFit,
  };
};
