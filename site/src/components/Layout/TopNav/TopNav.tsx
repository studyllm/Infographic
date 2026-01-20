import { disableBodyScroll, enableBodyScroll } from 'body-scroll-lock';
import cn from 'classnames';
import NextLink from 'next/link';
import { useRouter } from 'next/router';
import * as React from 'react';
import {
  startTransition,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import { IconClose } from 'components/Icon/IconClose';
import { IconHamburger } from 'components/Icon/IconHamburger';
import { IconSearch } from 'components/Icon/IconSearch';
import { IconStarTwinkle } from 'components/Icon/IconStarTwinkle';
import { Search } from 'components/Search';
import { useLocaleBundle } from '../../../hooks/useTranslation';
import { Logo } from '../../Logo';
import { SidebarRouteTree } from '../Sidebar';
import type { RouteItem } from '../getRouteMeta';
import BrandMenu from './BrandMenu';

const TRANSLATIONS = {
  'zh-CN': {
    gallery: '示例',
    ai: 'AI',
  },
  'en-US': {
    gallery: 'Gallery',
    ai: 'AI',
  },
};

const useIsoLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

declare global {
  interface Window {
    // @ts-expect-error ignore
    __theme: string;
    __setPreferredTheme: (theme: string) => void;
  }
}

function Link({
  href,
  children,
  ...props
}: React.AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <NextLink
      href={`${href}`}
      className="inline leading-normal transition duration-100 ease-in border-b border-opacity-0 text-primary dark:text-primary-dark hover:text-link hover:dark:text-link-dark border-link hover:border-opacity-100"
      {...props}>
      {children}
    </NextLink>
  );
}

function NavItem({ url, isActive, children }: any) {
  return (
    <div className="flex flex-auto sm:flex-1">
      <Link
        href={url}
        className={cn(
          'active:scale-95 transition-transform w-full text-center outline-link py-1.5 px-1.5 xs:px-3 sm:px-4 rounded-full capitalize whitespace-nowrap',
          !isActive && 'hover:bg-primary/5 hover:dark:bg-primary-dark/5',
          isActive &&
          'bg-highlight dark:bg-highlight-dark text-link dark:text-link-dark'
        )}>
        {children}
      </Link>
    </div>
  );
}

function Kbd(props: { children?: React.ReactNode; wide?: boolean }) {
  const { wide, ...rest } = props;
  const width = wide ? 'w-10' : 'w-5';

  return (
    <kbd
      className={`${width} h-5 border border-transparent me-1 bg-wash dark:bg-wash-dark text-gray-30 align-middle p-0 inline-flex justify-center items-center text-xs text-center rounded-md`}
      {...rest}
    />
  );
}

export default function TopNav({
  routeTree,
  breadcrumbs,
  section,
  hideBrandWhenHeroVisible = false,
  overlayOnHome = false,
  heroAnchorId = 'home-hero-brand',
}: {
  routeTree: RouteItem;
  breadcrumbs: RouteItem[];
  section:
  | 'learn'
  | 'reference'
  | 'gallery'
  | 'ai'
  | 'icon'
  | 'home'
  | 'editor'
  | 'unknown';
  hideBrandWhenHeroVisible?: boolean;
  overlayOnHome?: boolean;
  heroAnchorId?: string;
}) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isHeroVisible, setIsHeroVisible] = useState(
    () => hideBrandWhenHeroVisible
  );
  const navTexts = useLocaleBundle(TRANSLATIONS);
  const searchEnabled = false;
  const scrollParentRef = useRef<HTMLDivElement>(null);
  const { asPath } = useRouter();

  // HACK. Fix up the data structures instead.
  if ((routeTree as any).routes.length === 1) {
    routeTree = (routeTree as any).routes[0];
  }

  // While the overlay is open, disable body scroll.
  useEffect(() => {
    if (isMenuOpen) {
      const preferredScrollParent = scrollParentRef.current!;
      disableBodyScroll(preferredScrollParent);
      return () => enableBodyScroll(preferredScrollParent);
    } else {
      return undefined;
    }
  }, [isMenuOpen]);

  // Close the overlay on any navigation.
  useEffect(() => {
    setIsMenuOpen(false);
  }, [asPath]);

  // Also close the overlay if the window gets resized past mobile layout.
  // (This is also important because we don't want to keep the body locked!)
  useEffect(() => {
    const media = window.matchMedia(`(max-width: 1023px)`);

    function closeIfNeeded() {
      if (!media.matches) {
        setIsMenuOpen(false);
      }
    }

    closeIfNeeded();
    media.addEventListener('change', closeIfNeeded);
    return () => {
      media.removeEventListener('change', closeIfNeeded);
    };
  }, []);

  const scrollDetectorRef = useRef(null);
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          setIsScrolled(!entry.isIntersecting);
        });
      },
      {
        root: null,
        rootMargin: `0px 0px`,
        threshold: 0,
      }
    );
    observer.observe(scrollDetectorRef.current!);
    return () => observer.disconnect();
  }, []);

  const onOpenSearch = useCallback(() => {
    startTransition(() => {
      setShowSearch(true);
    });
  }, []);

  useIsoLayoutEffect(() => {
    if (!hideBrandWhenHeroVisible) return;
    const hero = document.getElementById(heroAnchorId || 'home-hero-brand');
    if (!hero) {
      setIsHeroVisible(false);
      return;
    }

    const computeHeroVisible = () => {
      const rect = hero.getBoundingClientRect();
      return rect.bottom > 0 && rect.top < window.innerHeight * 0.94; // mirrors rootMargin -6%
    };

    // Sync initial visibility to avoid logo flash before observer fires.
    setIsHeroVisible(computeHeroVisible());

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => setIsHeroVisible(entry.isIntersecting));
      },
      { threshold: 0, rootMargin: '-6% 0px 0px 0px' }
    );
    observer.observe(hero);
    return () => observer.disconnect();
  }, [hideBrandWhenHeroVisible, heroAnchorId]);

  const onCloseSearch = useCallback(() => {
    setShowSearch(false);
  }, []);

  const isNavTransparent =
    hideBrandWhenHeroVisible && isHeroVisible && !isScrolled && !isMenuOpen;

  const wrapperClass = overlayOnHome
    ? isMenuOpen
      ? 'fixed inset-0 flex flex-col z-40'
      : 'fixed top-0 inset-x-0 z-40'
    : isMenuOpen
      ? 'h-screen sticky top-0 lg:bottom-0 lg:h-screen flex flex-col shadow-nav dark:shadow-nav-dark z-20'
      : 'z-40 sticky top-0';

  return (
    <>
      {searchEnabled && (
        <Search
          isOpen={showSearch}
          onOpen={onOpenSearch}
          onClose={onCloseSearch}
        />
      )}
      <div ref={scrollDetectorRef} />
      <div className={cn(wrapperClass)}>
        <nav
          className={cn(
            'duration-300 transition-shadow items-center w-full flex justify-between px-1.5 lg:pe-5 lg:ps-4 z-40',
            isNavTransparent
              ? 'bg-transparent shadow-none backdrop-blur-0 backdrop-filter-none'
              : 'bg-wash dark:bg-wash-dark bg-opacity-90 dark:bg-opacity-95 backdrop-filter backdrop-blur-lg backdrop-saturate-200',
            {
              'dark:shadow-nav-dark shadow-nav':
                (isScrolled || isMenuOpen) && !isNavTransparent,
            }
          )}>
          <div className="flex items-center justify-between w-full h-16 gap-0 sm:gap-3">
            <div
              className={cn(
                'flex flex-row 3xl:flex-1 items-centers transition-opacity duration-200',
                hideBrandWhenHeroVisible && isHeroVisible
                  ? 'opacity-0 pointer-events-none'
                  : 'opacity-100'
              )}>
              <button
                type="button"
                aria-label="Menu"
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                className={cn(
                  'active:scale-95 transition-transform flex lg:hidden w-12 h-12 rounded-full items-center justify-center hover:bg-primary/5 hover:dark:bg-primary-dark/5 outline-link',
                  {
                    'text-link dark:text-link-dark': isMenuOpen,
                  }
                )}>
                {isMenuOpen ? <IconClose /> : <IconHamburger />}
              </button>
              <BrandMenu>
                <div className="flex items-center">
                  <div>
                    <NextLink
                      href="/"
                      className={`active:scale-95 overflow-hidden transition-transform relative items-center text-primary dark:text-primary-dark p-1 whitespace-nowrap outline-link rounded-full 3xl:rounded-xl inline-flex text-lg font-normal gap-2`}>
                      <Logo
                        className={cn(
                          'text-sm me-0 w-10 h-10 text-brand dark:text-brand-dark flex origin-center transition-all ease-in-out'
                        )}
                      />
                    </NextLink>
                  </div>
                </div>
              </BrandMenu>
              <div className="flex flex-column justify-center items-center">
                <NextLink
                  href="/"
                  className=" flex py-2 flex-column justify-center items-center text-gray-50 dark:text-gray-30 hover:text-link hover:dark:text-link-dark hover:no-underline text-lg font-bold ms-1 cursor-pointer">
                  AI生成信息图
                </NextLink>
              </div>
            </div>
            {searchEnabled && (
              <div className="items-center justify-center flex-1 hidden w-full md:flex 3xl:w-auto 3xl:shrink-0 3xl:justify-center">
                <button
                  type="button"
                  className={cn(
                    'flex 3xl:w-[56rem] 3xl:mx-0 relative ps-4 pe-1 py-1 h-10 bg-gray-30/20 dark:bg-gray-40/20 outline-none focus:outline-link betterhover:hover:bg-opacity-80 pointer items-center text-start w-full text-gray-30 rounded-full align-middle text-base'
                  )}
                  onClick={onOpenSearch}>
                  <IconSearch className="align-middle me-3 text-gray-30 shrink-0 group-betterhover:hover:text-gray-70" />
                  Search
                  <span className="hidden ms-auto sm:flex item-center me-1">
                    <Kbd data-platform="mac">⌘</Kbd>
                    <Kbd data-platform="win" wide>
                      Ctrl
                    </Kbd>
                    <Kbd>K</Kbd>
                  </span>
                </button>
              </div>
            )}
            <div className="text-base justify-center items-center gap-1.5 flex 3xl:flex-1 flex-row 3xl:justify-end">
              <div className="mx-2.5 gap-1.5 hidden lg:flex">
                <NavItem
                  isActive={section === 'ai' || section === 'home'}
                  url="/ai">
                  <span className="inline-flex items-center justify-center gap-1.5">
                    <IconStarTwinkle className="w-4 h-4" />
                    {navTexts.ai}
                  </span>
                </NavItem>
                <NavItem isActive={section === 'gallery'} url="/gallery">
                  {navTexts.gallery}
                </NavItem>
              </div>
              <div className="flex w-full md:hidden"></div>

              {/* <div className="flex items-center -space-x-2.5 xs:space-x-0 ">
                {searchEnabled && (
                  <div className="flex md:hidden">
                    <button
                      aria-label="Search"
                      type="button"
                      className="flex items-center justify-center w-12 h-12 transition-transform rounded-full active:scale-95 md:hidden hover:bg-secondary-button hover:dark:bg-secondary-button-dark outline-link"
                      onClick={onOpenSearch}>
                      <IconSearch className="w-5 h-5 align-middle" />
                    </button>
                  </div>
                )}
                <div className="flex dark:hidden">
                  <button
                    type="button"
                    aria-label="Use Dark Mode"
                    onClick={() => {
                      window.__setPreferredTheme('dark');
                    }}
                    className="flex items-center justify-center w-12 h-12 transition-transform rounded-full active:scale-95 hover:bg-primary/5 hover:dark:bg-primary-dark/5 outline-link">
                    {darkIcon}
                  </button>
                </div>
                <div className="hidden dark:flex">
                  <button
                    type="button"
                    aria-label="Use Light Mode"
                    onClick={() => {
                      window.__setPreferredTheme('light');
                    }}
                    className="flex items-center justify-center w-12 h-12 transition-transform rounded-full active:scale-95 hover:bg-primary/5 hover:dark:bg-primary-dark/5 outline-link">
                    {lightIcon}
                  </button>
                </div>
                <div className="flex">
                  <LanguageSwitcher />
                </div>
                <div className="flex">
                  <Link
                    href="https://github.com/antvis/infographic"
                    target="_blank"
                    rel="noreferrer noopener"
                    aria-label="Open on GitHub"
                    className="flex items-center justify-center w-12 h-12 transition-transform rounded-full active:scale-95 hover:bg-primary/5 hover:dark:bg-primary-dark/5 outline-link">
                    <IconGitHub />
                  </Link>
                </div>
              </div> */}
            </div>
          </div>
        </nav>

        {isMenuOpen && (
          <div
            ref={scrollParentRef}
            className="overflow-y-scroll isolate no-bg-scrollbar lg:w-[342px] grow bg-wash dark:bg-wash-dark">
            <aside
              className={cn(
                `lg:grow lg:flex flex-col w-full pb-8 lg:pb-0 lg:max-w-custom-xs z-40`,
                isMenuOpen ? 'block z-30' : 'hidden lg:block'
              )}>
              <nav
                role="navigation"
                style={{ '--bg-opacity': '.2' } as React.CSSProperties} // Need to cast here because CSS vars aren't considered valid in TS types (cuz they could be anything)
                className="w-full pt-4 scrolling-touch lg:h-auto grow pe-0 lg:pe-5 lg:py-6 md:pt-4 lg:pt-4 scrolling-gpu">
                {/* No fallback UI so need to be careful not to suspend directly inside. */}
                <Suspense fallback={null}>
                  <div className="ps-3 xs:ps-5 xs:gap-0.5 xs:text-base overflow-x-auto flex flex-row lg:hidden text-base font-bold text-secondary dark:text-secondary-dark">
                    <NavItem
                      isActive={section === 'ai' || section === 'home'}
                      url="/ai">
                      <span className="inline-flex items-center justify-center gap-1.5">
                        <IconStarTwinkle className="w-4 h-4" />
                        {navTexts.ai}
                      </span>
                    </NavItem>
                    <NavItem isActive={section === 'gallery'} url="/gallery">
                      {navTexts.gallery}
                    </NavItem>
                  </div>
                  <div
                    role="separator"
                    className="mt-4 mb-2 border-b ms-5 border-border dark:border-border-dark"
                  />
                  <SidebarRouteTree
                    // Don't share state between the desktop and mobile versions.
                    // This avoids unnecessary animations and visual flicker.
                    key={isMenuOpen ? 'mobile-overlay' : 'desktop-or-hidden'}
                    routeTree={routeTree}
                    breadcrumbs={breadcrumbs}
                    isForceExpanded={isMenuOpen}
                  />
                </Suspense>
                <div className="h-16" />
              </nav>
            </aside>
          </div>
        )}
      </div>
    </>
  );
}
