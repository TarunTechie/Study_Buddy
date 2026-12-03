'use client';

import { useState } from 'react';
import { ChevronIcon, FileIcon, SidebarIcon, TrashIcon, UploadIcon } from './icons';
import '../styles/sidebar.css';

interface SubjectSidebarProps {
  open: boolean;
  onToggle: () => void;
  folderStructure: Record<string, string[]>;
  activeSubject: string;
  onSelectSubject: (subject: string) => void;
  onAddSubject: () => void;
  onUploadToSubject: (subject: string) => void;
  onDeleteSubject: (subject: string) => void;
  onDeleteFile: (subject: string, fileName: string) => void;
}

export default function SubjectSidebar({
  open,
  onToggle,
  folderStructure,
  activeSubject,
  onSelectSubject,
  onAddSubject,
  onUploadToSubject,
  onDeleteSubject,
  onDeleteFile,
}: SubjectSidebarProps) {
  const [expandedMap, setExpandedMap] = useState<Record<string, boolean>>({});

  function toggleExpanded(subjectName: string) {
    setExpandedMap((prev) => ({ ...prev, [subjectName]: !prev[subjectName] }));
  }

  const subjects = Object.entries(folderStructure);

  return (
    <>
      {open && (
        <div
          className="sidebar-backdrop"
          onClick={onToggle}
          aria-hidden="true"
        />
      )}

      <aside
        className={`subject-sidebar ${open ? 'is-open' : 'is-collapsed'}`}
        aria-label="Subjects"
        aria-hidden={!open}
      >
        <div className="subject-sidebar__inner">
          <div className="subject-sidebar__top">
            <span className="subject-sidebar__heading">Subjects</span>
            <button
              type="button"
              className="sidebar-icon-btn"
              onClick={onToggle}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
            >
              <SidebarIcon />
            </button>
          </div>

          <button
            type="button"
            className="subject-sidebar__add"
            onClick={onAddSubject}
          >
            + New subject
          </button>

          <nav className="subject-sidebar__list" aria-label="Subject list">
            {subjects.length === 0 ? (
              <p className="subject-sidebar__empty">No subjects yet</p>
            ) : (
              subjects.map(([subjectName, files]) => {
                const isActive = subjectName === activeSubject;
                const isExpanded = Boolean(expandedMap[subjectName]);

                return (
                  <div
                    key={subjectName}
                    className={`sidebar-subject ${isExpanded ? 'is-expanded' : ''}`}
                  >
                    <div
                      className={`sidebar-subject__row ${isActive ? 'is-active' : ''}`}
                    >
                      <button
                        type="button"
                        className="sidebar-subject__select"
                        onClick={() => onSelectSubject(subjectName)}
                        aria-current={isActive ? 'page' : undefined}
                        title={subjectName}
                      >
                        <span className="sidebar-subject__name">{subjectName}</span>
                      </button>

                      <div className="sidebar-subject__actions">
                        <button
                          type="button"
                          className="sidebar-action-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            onUploadToSubject(subjectName);
                          }}
                          aria-label={`Upload files to ${subjectName}`}
                          title="Upload & embed files"
                        >
                          <UploadIcon />
                        </button>
                        <button
                          type="button"
                          className="sidebar-action-btn sidebar-action-btn--danger"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteSubject(subjectName);
                          }}
                          aria-label={`Delete subject ${subjectName}`}
                          title="Delete subject"
                        >
                          <TrashIcon />
                        </button>
                        <button
                          type="button"
                          className="sidebar-action-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleExpanded(subjectName);
                          }}
                          aria-expanded={isExpanded}
                          aria-label={`Show files in ${subjectName}`}
                          title={isExpanded ? 'Hide files' : 'Show files'}
                        >
                          <ChevronIcon className={`sidebar-chev ${isExpanded ? 'is-expanded' : ''}`} />
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="sidebar-files">
                        {files.length === 0 ? (
                          <p className="sidebar-files__empty">No files uploaded</p>
                        ) : (
                          <ul className="sidebar-files__list" role="list">
                            {files.map((fileName) => (
                              <li
                                key={fileName}
                                className="sidebar-files__item"
                                title={fileName}
                              >
                                <span className="sidebar-files__icon">
                                  <FileIcon />
                                </span>
                                <span className="sidebar-files__name">{fileName}</span>
                                <button
                                  type="button"
                                  className="sidebar-action-btn sidebar-action-btn--danger sidebar-files__delete"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onDeleteFile(subjectName, fileName);
                                  }}
                                  aria-label={`Delete ${fileName} from ${subjectName}`}
                                  title="Delete file"
                                >
                                  <TrashIcon />
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </nav>
        </div>
      </aside>
    </>
  );
}
