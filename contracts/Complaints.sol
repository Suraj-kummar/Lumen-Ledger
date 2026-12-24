// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title Lumen Ledger - Decentralized Complaint System (DCS)
 * @notice Censorship-resistant civic grievance registry with immutable timestamps,
 *         strict lifecycle transitions, time-bound public escalation, role-based
 *         official assignment, and IPFS proof-of-resolution.
 */
contract Complaints {
    enum Status {
        OPEN,
        IN_PROGRESS,
        RESOLVED,
        ESCALATED
    }

    struct Complaint {
        uint256 id;
        address complainant;
        string cid;
        string department;
        string category;
        uint256 timestamp;
        uint256 updatedAt;
        uint256 escalationDeadline;
        Status status;
        address assignedOfficial;
        string resolutionCid;
        string resolutionNote;
        bool wasEscalated;
    }

    struct StatusRecord {
        Status status;
        address actor;
        uint256 timestamp;
        string note;
    }

    struct Evidence {
        address submitter;
        string cid;
        string note;
        uint256 timestamp;
    }

    struct Stats {
        uint256 total;
        uint256 open;
        uint256 inProgress;
        uint256 resolved;
        uint256 escalated;
        uint256 totalEscalated;
    }

    uint256 public constant ESCALATION_PERIOD = 7 days;
    uint256 public constant MAX_FIELD_LENGTH = 128;
    uint256 public constant MAX_NOTE_LENGTH = 280;

    address public admin;
    address public pendingAdmin;

    uint256 public complaintCount;
    Stats private _stats;

    mapping(uint256 => Complaint) private _complaints;
    mapping(address => uint256[]) private _userComplaints;
    mapping(uint256 => StatusRecord[]) private _statusHistory;
    mapping(uint256 => Evidence[]) private _evidence;

    mapping(address => bool) public isOfficial;
    address[] private _officialList;
    mapping(address => uint256) private _officialIndex; // 1-based index

    // Custom errors
    error Unauthorized();
    error InvalidAddress();
    error InvalidInput(string field);
    error ComplaintNotFound(uint256 id);
    error InvalidStatusTransition(Status current, Status target);
    error EscalationPeriodNotElapsed(uint256 deadline, uint256 currentTime);
    error EscalationPeriodExpired(uint256 deadline, uint256 currentTime);
    error OfficialAlreadyAdded(address official);
    error OfficialNotFound(address official);
    error NoPendingAdmin();
    error NotAssignedOfficial();

    // Events
    event ComplaintSubmitted(
        uint256 indexed id,
        address indexed complainant,
        string cid,
        string department,
        string category,
        uint256 escalationDeadline
    );
    event OfficialAssigned(
        uint256 indexed id,
        address indexed previousOfficial,
        address indexed newOfficial,
        address assignedBy
    );
    event StatusUpdated(
        uint256 indexed id,
        Status indexed oldStatus,
        Status indexed newStatus,
        address actor,
        string note
    );
    event ComplaintEscalated(
        uint256 indexed id,
        address indexed triggeredBy,
        uint256 timestamp
    );
    event ComplaintResolved(
        uint256 indexed id,
        address indexed resolvedBy,
        string resolutionCid,
        string resolutionNote,
        uint256 timestamp
    );
    event EvidenceAdded(
        uint256 indexed id,
        address indexed submitter,
        string cid,
        string note,
        uint256 timestamp
    );
    event OfficialAdded(address indexed official, address indexed addedBy);
    event OfficialRemoved(address indexed official, address indexed removedBy);
    event AdminTransferInitiated(address indexed currentAdmin, address indexed pendingAdmin);
    event AdminTransferCancelled(address indexed currentAdmin, address indexed cancelledPendingAdmin);
    event AdminTransferred(address indexed previousAdmin, address indexed newAdmin);

    modifier onlyAdmin() {
        if (msg.sender != admin) revert Unauthorized();
        _;
    }

    modifier onlyAdminOrOfficial() {
        if (msg.sender != admin && !isOfficial[msg.sender]) revert Unauthorized();
        _;
    }

    modifier complaintExists(uint256 _id) {
        if (_id == 0 || _id > complaintCount) revert ComplaintNotFound(_id);
        _;
    }

    constructor() {
        admin = msg.sender;
    }

    // -------------------------------------------------------------------------
    // Admin & Role Management
    // -------------------------------------------------------------------------

    function addOfficial(address _official) external onlyAdmin {
        if (_official == address(0)) revert InvalidAddress();
        if (isOfficial[_official]) revert OfficialAlreadyAdded(_official);

        isOfficial[_official] = true;
        _officialList.push(_official);
        _officialIndex[_official] = _officialList.length; // 1-based

        emit OfficialAdded(_official, msg.sender);
    }

    function removeOfficial(address _official) external onlyAdmin {
        if (!isOfficial[_official]) revert OfficialNotFound(_official);

        isOfficial[_official] = false;
        uint256 idx = _officialIndex[_official] - 1;
        uint256 lastIdx = _officialList.length - 1;

        if (idx != lastIdx) {
            address lastOfficial = _officialList[lastIdx];
            _officialList[idx] = lastOfficial;
            _officialIndex[lastOfficial] = idx + 1;
        }

        _officialList.pop();
        delete _officialIndex[_official];

        emit OfficialRemoved(_official, msg.sender);
    }

    function transferAdmin(address _newAdmin) external onlyAdmin {
        if (_newAdmin == address(0)) revert InvalidAddress();
        pendingAdmin = _newAdmin;
        emit AdminTransferInitiated(admin, _newAdmin);
    }

    function cancelAdminTransfer() external onlyAdmin {
        if (pendingAdmin == address(0)) revert NoPendingAdmin();
        address cancelled = pendingAdmin;
        pendingAdmin = address(0);
        emit AdminTransferCancelled(admin, cancelled);
    }

    function acceptAdmin() external {
        if (pendingAdmin == address(0)) revert NoPendingAdmin();
        if (msg.sender != pendingAdmin) revert Unauthorized();
        address previousAdmin = admin;
        admin = pendingAdmin;
        pendingAdmin = address(0);
        emit AdminTransferred(previousAdmin, admin);
    }

    // -------------------------------------------------------------------------
    // Complaint Lifecycle
    // -------------------------------------------------------------------------

    /**
     * @notice Submit a new complaint anchored to an IPFS CID.
     */
    function submitComplaint(
        string calldata _cid,
        string calldata _department,
        string calldata _category
    ) external returns (uint256) {
        _validateNonEmpty(_cid, MAX_FIELD_LENGTH, "cid");
        _validateNonEmpty(_department, MAX_FIELD_LENGTH, "department");
        _validateNonEmpty(_category, MAX_FIELD_LENGTH, "category");

        uint256 newId = ++complaintCount;
        uint256 deadline = block.timestamp + ESCALATION_PERIOD;

        _complaints[newId] = Complaint({
            id: newId,
            complainant: msg.sender,
            cid: _cid,
            department: _department,
            category: _category,
            timestamp: block.timestamp,
            updatedAt: block.timestamp,
            escalationDeadline: deadline,
            status: Status.OPEN,
            assignedOfficial: address(0),
            resolutionCid: "",
            resolutionNote: "",
            wasEscalated: false
        });

        _userComplaints[msg.sender].push(newId);
        _statusHistory[newId].push(
            StatusRecord({
                status: Status.OPEN,
                actor: msg.sender,
                timestamp: block.timestamp,
                note: "Complaint submitted"
            })
        );

        _stats.total++;
        _stats.open++;

        emit ComplaintSubmitted(newId, msg.sender, _cid, _department, _category, deadline);
        return newId;
    }

    /**
     * @notice Assign an active official (or admin) to handle a complaint.
     */
    function assignOfficial(uint256 _id, address _official)
        external
        onlyAdmin
        complaintExists(_id)
    {
        if (_official == address(0)) revert InvalidAddress();
        if (_official != admin && !isOfficial[_official]) revert OfficialNotFound(_official);

        Complaint storage c = _complaints[_id];
        if (c.status == Status.RESOLVED) {
            revert InvalidStatusTransition(c.status, c.status);
        }

        address prev = c.assignedOfficial;
        c.assignedOfficial = _official;
        c.updatedAt = block.timestamp;

        emit OfficialAssigned(_id, prev, _official, msg.sender);
    }

    /**
     * @notice Move an OPEN complaint to IN_PROGRESS.
     * @dev Blocked once ESCALATION_PERIOD has elapsed so officials cannot dodge escalation.
     */
    function startReview(uint256 _id, string calldata _note)
        external
        onlyAdminOrOfficial
        complaintExists(_id)
    {
        _validateMaxLength(_note, MAX_NOTE_LENGTH, "note");

        Complaint storage c = _complaints[_id];
        if (c.status != Status.OPEN) {
            revert InvalidStatusTransition(c.status, Status.IN_PROGRESS);
        }
        if (block.timestamp >= c.escalationDeadline) {
            revert EscalationPeriodExpired(c.escalationDeadline, block.timestamp);
        }

        Status oldStatus = c.status;
        c.status = Status.IN_PROGRESS;
        c.updatedAt = block.timestamp;
        if (c.assignedOfficial == address(0)) {
            address prev = c.assignedOfficial;
            c.assignedOfficial = msg.sender;
            emit OfficialAssigned(_id, prev, msg.sender, msg.sender);
        }

        _stats.open--;
        _stats.inProgress++;

        string memory entryNote = bytes(_note).length > 0 ? _note : "Review started";
        _statusHistory[_id].push(
            StatusRecord({
                status: Status.IN_PROGRESS,
                actor: msg.sender,
                timestamp: block.timestamp,
                note: entryNote
            })
        );

        emit StatusUpdated(_id, oldStatus, Status.IN_PROGRESS, msg.sender, entryNote);
    }

    /**
     * @notice Resolve an IN_PROGRESS or ESCALATED complaint with mandatory IPFS proof.
     * @dev Only admin or the assigned official can resolve. OPEN complaints cannot skip review.
     */
    function resolveComplaint(
        uint256 _id,
        string calldata _resolutionCid,
        string calldata _resolutionNote
    ) external onlyAdminOrOfficial complaintExists(_id) {
        _validateNonEmpty(_resolutionCid, MAX_FIELD_LENGTH, "resolutionCid");
        _validateMaxLength(_resolutionNote, MAX_NOTE_LENGTH, "resolutionNote");

        Complaint storage c = _complaints[_id];
        if (c.status != Status.IN_PROGRESS && c.status != Status.ESCALATED) {
            revert InvalidStatusTransition(c.status, Status.RESOLVED);
        }
        if (msg.sender != admin && c.assignedOfficial != msg.sender) {
            revert NotAssignedOfficial();
        }

        Status oldStatus = c.status;
        c.status = Status.RESOLVED;
        c.updatedAt = block.timestamp;
        c.resolutionCid = _resolutionCid;
        c.resolutionNote = _resolutionNote;

        if (oldStatus == Status.IN_PROGRESS) {
            _stats.inProgress--;
        } else {
            _stats.escalated--;
        }
        _stats.resolved++;

        string memory entryNote = bytes(_resolutionNote).length > 0
            ? _resolutionNote
            : _resolutionCid;

        _statusHistory[_id].push(
            StatusRecord({
                status: Status.RESOLVED,
                actor: msg.sender,
                timestamp: block.timestamp,
                note: entryNote
            })
        );

        emit StatusUpdated(_id, oldStatus, Status.RESOLVED, msg.sender, entryNote);
        emit ComplaintResolved(_id, msg.sender, _resolutionCid, _resolutionNote, block.timestamp);
    }

    /**
     * @notice Publicly callable censorship-resistance trigger.
     *         Anyone can escalate an OPEN complaint once the 7-day SLA expires.
     */
    function triggerEscalation(uint256 _id) external complaintExists(_id) {
        Complaint storage c = _complaints[_id];
        if (c.status != Status.OPEN) {
            revert InvalidStatusTransition(c.status, Status.ESCALATED);
        }
        if (block.timestamp < c.escalationDeadline) {
            revert EscalationPeriodNotElapsed(c.escalationDeadline, block.timestamp);
        }

        Status oldStatus = c.status;
        c.status = Status.ESCALATED;
        c.wasEscalated = true;
        c.updatedAt = block.timestamp;

        _stats.open--;
        _stats.escalated++;
        _stats.totalEscalated++;

        _statusHistory[_id].push(
            StatusRecord({
                status: Status.ESCALATED,
                actor: msg.sender,
                timestamp: block.timestamp,
                note: "Escalated after SLA expiry"
            })
        );

        emit StatusUpdated(_id, oldStatus, Status.ESCALATED, msg.sender, "Escalated after SLA expiry");
        emit ComplaintEscalated(_id, msg.sender, block.timestamp);
    }

    /**
     * @notice Attach additional evidence or progress updates to an active complaint.
     *         Callable by the complainant, assigned official, or admin.
     */
    function addEvidence(
        uint256 _id,
        string calldata _cid,
        string calldata _note
    ) external complaintExists(_id) {
        _validateNonEmpty(_cid, MAX_FIELD_LENGTH, "cid");
        _validateMaxLength(_note, MAX_NOTE_LENGTH, "note");

        Complaint storage c = _complaints[_id];
        if (c.status == Status.RESOLVED) {
            revert InvalidStatusTransition(c.status, c.status);
        }
        if (
            msg.sender != c.complainant &&
            msg.sender != admin &&
            msg.sender != c.assignedOfficial
        ) {
            revert Unauthorized();
        }

        _evidence[_id].push(
            Evidence({
                submitter: msg.sender,
                cid: _cid,
                note: _note,
                timestamp: block.timestamp
            })
        );

        emit EvidenceAdded(_id, msg.sender, _cid, _note, block.timestamp);
    }

    // -------------------------------------------------------------------------
    // View Helpers
    // -------------------------------------------------------------------------

    function getComplaint(uint256 _id)
        external
        view
        complaintExists(_id)
        returns (Complaint memory)
    {
        return _complaints[_id];
    }

    /**
     * @notice Paginated list of complaints, newest first if `_newestFirst` is true.
     */
    function getComplaints(uint256 _offset, uint256 _limit, bool _newestFirst)
        external
        view
        returns (Complaint[] memory)
    {
        uint256 total = complaintCount;
        if (_offset >= total || _limit == 0) {
            return new Complaint[](0);
        }

        uint256 remaining = total - _offset;
        uint256 size = _limit < remaining ? _limit : remaining;
        Complaint[] memory page = new Complaint[](size);

        for (uint256 i = 0; i < size; i++) {
            uint256 id = _newestFirst ? (total - _offset - i) : (_offset + i + 1);
            page[i] = _complaints[id];
        }

        return page;
    }

    function getUserComplaints(address _user) external view returns (uint256[] memory) {
        return _userComplaints[_user];
    }

    function getStatusHistory(uint256 _id)
        external
        view
        complaintExists(_id)
        returns (StatusRecord[] memory)
    {
        return _statusHistory[_id];
    }

    function getEvidence(uint256 _id)
        external
        view
        complaintExists(_id)
        returns (Evidence[] memory)
    {
        return _evidence[_id];
    }

    function getStats() external view returns (Stats memory) {
        return _stats;
    }

    function getOfficials() external view returns (address[] memory) {
        return _officialList;
    }

    function canEscalate(uint256 _id) external view complaintExists(_id) returns (bool) {
        Complaint storage c = _complaints[_id];
        return c.status == Status.OPEN && block.timestamp >= c.escalationDeadline;
    }

    // -------------------------------------------------------------------------
    // Internal Validation
    // -------------------------------------------------------------------------

    function _validateNonEmpty(
        string calldata _value,
        uint256 _maxLen,
        string memory _field
    ) internal pure {
        uint256 len = bytes(_value).length;
        if (len == 0 || len > _maxLen) revert InvalidInput(_field);
    }

    function _validateMaxLength(
        string calldata _value,
        uint256 _maxLen,
        string memory _field
    ) internal pure {
        if (bytes(_value).length > _maxLen) revert InvalidInput(_field);
    }
}
