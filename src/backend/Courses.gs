/**
 * NICT STUDENT360 – AI-POWERED STUDENT ADMISSION AND FEE MANAGEMENT SYSTEM
 * Nilachala Institute of Computer Technology (NICT)
 *
 * Courses.gs - Central Course Master Operations
 */

/**
 * Returns all courses with active and status filters
 */
function getAllCourses(activeOnly) {
  var courses = getSheetData(CONFIG.SHEETS.COURSES);
  if (activeOnly) {
    return courses.filter(function(c) {
      return c.Status === "Active";
    });
  }
  return courses;
}

/**
 * Retrieves a single course by CourseID or CourseCode
 */
function getCourseById(identifier) {
  var courses = getSheetData(CONFIG.SHEETS.COURSES);
  for (var i = 0; i < courses.length; i++) {
    if (courses[i].CourseID === identifier || courses[i].CourseCode === identifier) {
      return courses[i];
    }
  }
  return null;
}

/**
 * Adds a new course to Course Master
 */
function addCourse(courseData, sessionUser) {
  if (!courseData.CourseName || !courseData.CourseCode || !courseData.TotalFee) {
    throw new Error("Course Name, Code and Total Fee are mandatory.");
  }

  // Check duplicate code
  var existing = getCourseById(courseData.CourseCode);
  if (existing) {
    throw new Error("A course with code '" + courseData.CourseCode + "' already exists.");
  }

  var courseId = "CRS_" + courseData.CourseCode.replace(/[^A-Za-z0-9]/g, "_").toUpperCase();
  var timestamp = new Date().toISOString();

  var record = {
    CourseID: courseId,
    CourseCode: String(courseData.CourseCode).trim().toUpperCase(),
    CourseName: String(courseData.CourseName).trim(),
    Category: courseData.Category || "NICT",
    DurationMonths: parseInt(courseData.DurationMonths, 10) || 6,
    TotalFee: parseFloat(courseData.TotalFee) || 0,
    AdmissionFee: parseFloat(courseData.AdmissionFee) || 0,
    InstallmentAllowed: courseData.InstallmentAllowed === true || courseData.InstallmentAllowed === "true",
    Eligibility: courseData.Eligibility || "",
    Status: courseData.Status || "Active",
    CreatedAt: timestamp,
    UpdatedAt: timestamp
  };

  appendRowData(CONFIG.SHEETS.COURSES, record);
  logAudit(sessionUser ? sessionUser.userId : "SYSTEM", sessionUser ? sessionUser.username : "Admin", "ADD_COURSE", "Course", courseId, "Added course: " + record.CourseName, "Success");

  return { success: true, course: record };
}

/**
 * Updates an existing course in Course Master
 */
function updateCourse(courseId, courseData, sessionUser) {
  var existing = getCourseById(courseId);
  if (!existing) throw new Error("Course not found: " + courseId);

  var timestamp = new Date().toISOString();
  var updateFields = {
    CourseName: courseData.CourseName || existing.CourseName,
    Category: courseData.Category || existing.Category,
    DurationMonths: courseData.DurationMonths !== undefined ? parseInt(courseData.DurationMonths, 10) : existing.DurationMonths,
    TotalFee: courseData.TotalFee !== undefined ? parseFloat(courseData.TotalFee) : existing.TotalFee,
    AdmissionFee: courseData.AdmissionFee !== undefined ? parseFloat(courseData.AdmissionFee) : existing.AdmissionFee,
    InstallmentAllowed: courseData.InstallmentAllowed !== undefined ? (courseData.InstallmentAllowed === true || courseData.InstallmentAllowed === "true") : existing.InstallmentAllowed,
    Eligibility: courseData.Eligibility !== undefined ? courseData.Eligibility : existing.Eligibility,
    Status: courseData.Status || existing.Status,
    UpdatedAt: timestamp
  };

  var ok = updateRowData(CONFIG.SHEETS.COURSES, "CourseID", courseId, updateFields);
  if (!ok) throw new Error("Failed to update course in sheet.");

  logAudit(sessionUser ? sessionUser.userId : "SYSTEM", sessionUser ? sessionUser.username : "Admin", "UPDATE_COURSE", "Course", courseId, "Updated course: " + updateFields.CourseName, "Success");

  return { success: true, course: updateFields };
}
