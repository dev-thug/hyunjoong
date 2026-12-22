import type { ReactNode } from 'react';
import PageShell from '@/components/layout/PageShell';

interface ProjectsLayoutProps {
  readonly children: ReactNode;
}

/**
 * 프로젝트 레이아웃
 * 프로젝트 목록 및 상세 페이지 공통 래퍼
 */
export default function ProjectsLayout({ children }: ProjectsLayoutProps) {
  return <PageShell>{children}</PageShell>;
}
